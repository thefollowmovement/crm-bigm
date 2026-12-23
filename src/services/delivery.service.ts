import "server-only";

import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  appRequests,
  channelListings,
  fileAttachments,
  platformAgreements,
  platformIncidents,
  platformStats,
  productFamilies,
  products,
  storePlatforms,
  stores,
} from "@/db/schema";
import { auditedInsert, auditedUpdate } from "@/lib/db/audited";
import { assertCan } from "@/lib/authz/guards";
import type { SessionUser } from "@/lib/auth/session";
import {
  DELIVERY_CHANNELS,
  platformStatus,
  type DeliveryChannel,
  type PlatformStatus,
} from "@/lib/delivery";
import { todayParis } from "@/lib/dates";
import { saveUpload } from "@/lib/files/storage";
import { mondayOf } from "@/lib/supply";
import type { ParsedStatRow } from "@/lib/csv/platform-stats-import";

// Plateformes de livraison (étape 62) : contrats, inscription des
// restaurants, cohérence des menus, incidents, performances hebdomadaires et
// suivi du prestataire de l'application Big M.

type Platform = (typeof platformAgreements.$inferSelect)["platform"];

async function openStores() {
  return db.query.stores.findMany({
    // Les boutiques en projet y figurent : on les inscrit avant l'ouverture.
    where: inArray(stores.status, ["EN_PROJET", "OUVERTE", "FERMEE_TEMPORAIREMENT"]),
    columns: { id: true, code: true, name: true, city: true },
    orderBy: [asc(stores.name)],
  });
}

export async function listDeliveryStores(actor: SessionUser) {
  assertCan(actor, "delivery:read");
  return openStores();
}

// ── Contrats ─────────────────────────────────────────────────────

export async function listAgreements(actor: SessionUser) {
  assertCan(actor, "delivery:read");
  const rows = await db.query.platformAgreements.findMany({
    orderBy: [asc(platformAgreements.platform), desc(platformAgreements.createdAt)],
  });
  const files = rows.length
    ? await db.query.fileAttachments.findMany({
        where: and(
          eq(fileAttachments.entityType, "PLATFORM_AGREEMENT"),
          inArray(
            fileAttachments.entityId,
            rows.map((r) => r.id)
          )
        ),
      })
    : [];
  return rows.map((row) => ({
    ...row,
    attachments: files.filter((f) => f.entityId === row.id),
  }));
}

export async function saveAgreement(
  actor: SessionUser,
  id: string | null,
  input: {
    platform: Platform;
    status: (typeof platformAgreements.$inferSelect)["status"];
    commissionPct: string | null;
    bonus: string | null;
    conditions: string | null;
    startDate: string | null;
    endDate: string | null;
  },
  file: File | null = null
) {
  assertCan(actor, "delivery:write");
  if (input.startDate && input.endDate && input.endDate < input.startDate) {
    throw new Error("La fin du contrat précède son début.");
  }
  const row = id
    ? await auditedUpdate({ id: actor.id }, platformAgreements, id, input)
    : await auditedInsert({ id: actor.id }, platformAgreements, {
        ...input,
        createdById: actor.id,
      });
  if (file) {
    await saveUpload(actor, file, {
      entityType: "PLATFORM_AGREEMENT",
      entityId: row.id,
    });
  }
  return row;
}

// ── Restaurants sur les plateformes ──────────────────────────────

export async function getRestaurantMatrix(actor: SessionUser) {
  assertCan(actor, "delivery:read");
  const [rows, accounts] = await Promise.all([
    openStores(),
    db.query.storePlatforms.findMany(),
  ]);
  return rows.map((store) => ({
    ...store,
    channels: Object.fromEntries(
      DELIVERY_CHANNELS.map((channel) => {
        const account = accounts.find(
          (a) => a.storeId === store.id && a.platform === channel
        );
        return [
          channel,
          account
            ? { status: platformStatus(account), accountRef: account.accountRef }
            : null,
        ];
      })
    ) as Record<
      DeliveryChannel,
      { status: PlatformStatus; accountRef: string | null } | null
    >,
  }));
}

export async function setRestaurantStatus(
  actor: SessionUser,
  input: {
    storeId: string;
    platform: DeliveryChannel;
    status: PlatformStatus;
    accountRef: string | null;
  },
  today = todayParis()
) {
  assertCan(actor, "delivery:write");
  const store = await db.query.stores.findFirst({
    where: eq(stores.id, input.storeId),
  });
  if (!store) throw new Error("Restaurant introuvable.");
  const existing = await db.query.storePlatforms.findFirst({
    where: and(
      eq(storePlatforms.storeId, input.storeId),
      eq(storePlatforms.platform, input.platform)
    ),
  });
  const values = {
    status: input.status,
    isActive: input.status === "ACTIF",
    accountRef: input.accountRef,
    // La première activation est conservée.
    activatedAt:
      existing?.activatedAt ?? (input.status === "ACTIF" ? today : null),
  };
  return existing
    ? auditedUpdate({ id: actor.id }, storePlatforms, existing.id, values)
    : auditedInsert({ id: actor.id }, storePlatforms, {
        storeId: input.storeId,
        platform: input.platform,
        ...values,
      });
}

// ── Menus, prix et photos ────────────────────────────────────────

export async function getMenuMatrix(actor: SessionUser) {
  assertCan(actor, "delivery:read");
  const [rows, listings] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        family: productFamilies.name,
      })
      .from(products)
      .innerJoin(productFamilies, eq(products.familyId, productFamilies.id))
      .where(eq(products.isActive, true))
      .orderBy(asc(productFamilies.name), asc(products.name)),
    db.query.channelListings.findMany(),
  ]);
  return rows.map((product) => ({
    ...product,
    listings: listings.filter((l) => l.productId === product.id),
  }));
}

export async function saveListings(
  actor: SessionUser,
  productId: string,
  entries: {
    platform: DeliveryChannel;
    price: string | null;
    isListed: boolean;
    photoOk: boolean;
  }[]
) {
  assertCan(actor, "delivery:write");
  const existing = await db.query.channelListings.findMany({
    where: eq(channelListings.productId, productId),
  });
  for (const entry of entries) {
    const current = existing.find((l) => l.platform === entry.platform);
    if (current) {
      await auditedUpdate({ id: actor.id }, channelListings, current.id, entry);
    } else {
      await auditedInsert({ id: actor.id }, channelListings, {
        ...entry,
        productId,
        createdById: actor.id,
      });
    }
  }
}

// ── Incidents ────────────────────────────────────────────────────

type Incident = typeof platformIncidents.$inferSelect;

export async function listPlatformIncidents(actor: SessionUser) {
  assertCan(actor, "delivery:read");
  return db.query.platformIncidents.findMany({
    with: { store: { columns: { name: true } } },
    // Les incidents ouverts d'abord (ordre de l'énumération).
    orderBy: [asc(platformIncidents.status), desc(platformIncidents.date)],
    limit: 200,
  });
}

export async function createPlatformIncident(
  actor: SessionUser,
  input: {
    storeId: string;
    platform: DeliveryChannel;
    type: Incident["type"];
    date: string;
    refundAmount: string | null;
    description: string;
  }
) {
  assertCan(actor, "delivery:write");
  return auditedInsert({ id: actor.id }, platformIncidents, {
    ...input,
    createdById: actor.id,
  });
}

export async function resolvePlatformIncident(
  actor: SessionUser,
  id: string,
  resolution: string | null
) {
  assertCan(actor, "delivery:write");
  if (!resolution) throw new Error("Décrivez la résolution pour clore l'incident.");
  return auditedUpdate({ id: actor.id }, platformIncidents, id, {
    status: "RESOLU",
    resolution,
  });
}

// ── Performances hebdomadaires ───────────────────────────────────

export type StatInput = {
  storeId: string;
  platform: DeliveryChannel;
  weekStart: string;
  revenue: string;
  orders: number;
  rating: string | null;
  cancellations: number;
};

async function upsertStat(actor: SessionUser, input: StatInput) {
  if (input.rating !== null && Number(input.rating) > 5) {
    throw new Error("La note est sur 5.");
  }
  const values = { ...input, weekStart: mondayOf(input.weekStart) };
  const existing = await db.query.platformStats.findFirst({
    where: and(
      eq(platformStats.storeId, values.storeId),
      eq(platformStats.platform, values.platform),
      eq(platformStats.weekStart, values.weekStart)
    ),
  });
  if (existing) {
    await auditedUpdate({ id: actor.id }, platformStats, existing.id, values);
    return "updated" as const;
  }
  await auditedInsert({ id: actor.id }, platformStats, {
    ...values,
    createdById: actor.id,
  });
  return "created" as const;
}

export async function savePlatformStat(actor: SessionUser, input: StatInput) {
  assertCan(actor, "delivery:write");
  return upsertStat(actor, input);
}

export async function importPlatformStats(
  actor: SessionUser,
  rows: ParsedStatRow[]
) {
  assertCan(actor, "delivery:write");
  const known = await db.query.stores.findMany({
    columns: { id: true, code: true },
  });
  const byCode = new Map(known.map((s) => [s.code.toUpperCase(), s.id]));
  const report = { created: 0, updated: 0, errors: [] as string[] };
  for (const { line, storeCode, ...row } of rows) {
    const storeId = byCode.get(storeCode.toUpperCase());
    if (!storeId) {
      report.errors.push(`Ligne ${line} : boutique « ${storeCode} » inconnue.`);
      continue;
    }
    report[await upsertStat(actor, { ...row, storeId })] += 1;
  }
  return report;
}

// Cumul par restaurant × plateforme sur une période (semaines dont le lundi
// tombe dans la période). La note est la moyenne des notes saisies.
export async function getPerformance(
  actor: SessionUser,
  range: { from: string; to: string }
) {
  assertCan(actor, "delivery:read");
  return db
    .select({
      storeId: stores.id,
      store: stores.name,
      platform: platformStats.platform,
      revenue: sql<string>`sum(${platformStats.revenue})::numeric(14,2)::text`,
      orders: sql<number>`sum(${platformStats.orders})::int`,
      cancellations: sql<number>`sum(${platformStats.cancellations})::int`,
      rating: sql<string | null>`avg(${platformStats.rating})::numeric(3,2)::text`,
    })
    .from(platformStats)
    .innerJoin(stores, eq(platformStats.storeId, stores.id))
    .where(
      and(
        gte(platformStats.weekStart, range.from),
        lte(platformStats.weekStart, range.to)
      )
    )
    .groupBy(stores.id, platformStats.platform)
    .orderBy(asc(stores.name), asc(platformStats.platform));
}

// ── Prestataire de l'appli Big M ─────────────────────────────────

type AppRequest = typeof appRequests.$inferSelect;

export async function listAppRequests(actor: SessionUser) {
  assertCan(actor, "delivery:read");
  return db.query.appRequests.findMany({
    orderBy: [asc(appRequests.status), desc(appRequests.createdAt)],
    limit: 200,
  });
}

export async function createAppRequest(
  actor: SessionUser,
  input: {
    type: AppRequest["type"];
    title: string;
    description: string | null;
    priority: AppRequest["priority"];
  }
) {
  assertCan(actor, "delivery:write");
  return auditedInsert({ id: actor.id }, appRequests, {
    ...input,
    createdById: actor.id,
  });
}

export async function setAppRequestStatus(
  actor: SessionUser,
  id: string,
  status: AppRequest["status"],
  today = todayParis()
) {
  assertCan(actor, "delivery:write");
  const existing = await db.query.appRequests.findFirst({
    where: eq(appRequests.id, id),
  });
  if (!existing) throw new Error("Demande introuvable.");
  return auditedUpdate({ id: actor.id }, appRequests, id, {
    status,
    // Les dates de transmission et de livraison suivent le statut.
    sentDate:
      status === "A_TRANSMETTRE" ? null : (existing.sentDate ?? today),
    deliveredDate: status === "LIVRE" ? today : null,
  });
}
