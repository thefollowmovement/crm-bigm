import "server-only";

import { and, asc, desc, eq, inArray } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  acctStructures,
  delistings,
  depots,
  fileAttachments,
  ingredientPrices,
  ingredients,
  supplierIncidents,
  users,
} from "@/db/schema";
import { auditedInsert, auditedUpdate } from "@/lib/db/audited";
import { assertCan } from "@/lib/authz/guards";
import type { SessionUser } from "@/lib/auth/session";
import { saveUpload } from "@/lib/files/storage";
import { todayParis } from "@/lib/dates";
import { notify } from "@/services/notifications.service";

// Achats et fournisseurs (arborescence DG, étape 55) : incidents
// fournisseurs, déréférencements et mercuriale (tarifs par dépôt).

type IncidentRow = typeof supplierIncidents.$inferSelect;

// Noms proposés à la saisie : DPS + fournisseurs du référentiel comptable.
export async function listSupplierNames(actor: SessionUser): Promise<string[]> {
  assertCan(actor, "supplier:read");
  const rows = await db.query.acctStructures.findMany({
    where: inArray(acctStructures.type, ["FOURNISSEUR", "DPS", "PARTENAIRE"]),
    columns: { name: true },
    orderBy: [asc(acctStructures.name)],
  });
  return [...new Set(["DPS Market", ...rows.map((r) => r.name)])];
}

// ── Incidents ────────────────────────────────────────────────────

export async function listIncidents(
  actor: SessionUser,
  filters: { openOnly?: boolean } = {}
) {
  assertCan(actor, "supplier:read");
  const rows = await db.query.supplierIncidents.findMany({
    where: filters.openOnly
      ? inArray(supplierIncidents.status, ["OUVERT", "EN_COURS"])
      : undefined,
    orderBy: [desc(supplierIncidents.occurredOn), desc(supplierIncidents.createdAt)],
    with: { store: { columns: { id: true, code: true, name: true } } },
  });
  const ids = rows.map((r) => r.id);
  const files = ids.length
    ? await db.query.fileAttachments.findMany({
        where: and(
          eq(fileAttachments.entityType, "SUPPLIER_INCIDENT"),
          inArray(fileAttachments.entityId, ids)
        ),
        columns: { id: true, entityId: true, originalName: true },
      })
    : [];
  return rows.map((row) => ({
    ...row,
    attachments: files.filter((f) => f.entityId === row.id),
  }));
}

export async function createIncident(
  actor: SessionUser,
  input: {
    supplierName: string;
    storeId: string | null;
    category: IncidentRow["category"];
    severity: IncidentRow["severity"];
    occurredOn: string;
    description: string;
    file: File | null;
  }
) {
  assertCan(actor, "supplier:write");
  const { file, ...values } = input;
  const row = await auditedInsert({ id: actor.id }, supplierIncidents, {
    ...values,
    createdById: actor.id,
  });
  if (file) {
    await saveUpload(actor, file, {
      entityType: "SUPPLIER_INCIDENT",
      entityId: row.id,
    });
  }
  return row;
}

export async function updateIncident(
  actor: SessionUser,
  id: string,
  input: { status: IncidentRow["status"]; resolution: string | null }
) {
  assertCan(actor, "supplier:write");
  const existing = await db.query.supplierIncidents.findFirst({
    where: eq(supplierIncidents.id, id),
  });
  if (!existing) throw new Error("Incident introuvable.");
  if (input.status === "RESOLU" && !input.resolution) {
    throw new Error("Décrivez la résolution pour clore l'incident.");
  }
  return auditedUpdate({ id: actor.id }, supplierIncidents, id, input);
}

// ── Déréférencements ─────────────────────────────────────────────

export async function listDelistings(actor: SessionUser) {
  assertCan(actor, "supplier:read");
  return db.query.delistings.findMany({
    orderBy: [desc(delistings.createdAt)],
  });
}

export async function createDelisting(
  actor: SessionUser,
  input: {
    supplierName: string;
    productName: string | null;
    reason: string;
    replacement: string | null;
    effectiveOn: string | null;
  }
) {
  assertCan(actor, "supplier:write");
  const row = await auditedInsert({ id: actor.id }, delistings, {
    ...input,
    createdById: actor.id,
  });
  const directors = await db.query.users.findMany({
    where: and(eq(users.role, "DIRECTION"), eq(users.isActive, true)),
    columns: { id: true },
  });
  await notify(
    directors.map((d) => d.id).filter((id) => id !== actor.id),
    {
      type: "ALERTE",
      title: "Déréférencement à valider",
      body: [row.supplierName, row.productName].filter(Boolean).join(" — "),
      link: "/fournisseurs/dereferencements",
    }
  );
  return row;
}

export async function decideDelisting(
  actor: SessionUser,
  id: string,
  approve: boolean
) {
  assertCan(actor, "direction:cockpit");
  const existing = await db.query.delistings.findFirst({
    where: eq(delistings.id, id),
  });
  if (!existing) throw new Error("Demande introuvable.");
  if (existing.status !== "A_VALIDER") {
    throw new Error("Cette demande a déjà été traitée.");
  }
  const row = await auditedUpdate({ id: actor.id }, delistings, id, {
    status: approve ? "VALIDE" : "REFUSE",
    decidedById: actor.id,
    decidedAt: new Date(),
  });
  if (existing.createdById !== actor.id) {
    await notify([existing.createdById], {
      type: "ALERTE",
      title: `Déréférencement ${approve ? "validé" : "refusé"}`,
      body: [existing.supplierName, existing.productName]
        .filter(Boolean)
        .join(" — "),
      link: "/fournisseurs/dereferencements",
    });
  }
  return row;
}

// ── Mercuriale ───────────────────────────────────────────────────

export type MercurialeLine = {
  ingredientId: string;
  ingredient: string;
  reference: string | null;
  range: string | null;
  packQuantity: string | null;
  packUnit: "KG" | "L" | "PIECE" | "COLIS" | null;
  unit: "KG" | "L" | "PIECE" | "COLIS";
  depotId: string;
  depot: string;
  price: string;
  effectiveDate: string;
  previousPrice: string | null;
  // Variation en % (1 décimale) par rapport au tarif précédent.
  changePct: number | null;
};

// Tarif en vigueur à la date du jour (et précédent) par ingrédient et dépôt.
export async function getMercuriale(
  actor: SessionUser,
  today = todayParis()
): Promise<MercurialeLine[]> {
  assertCan(actor, "foodcost:read");
  const rows = await db
    .select({
      ingredientId: ingredients.id,
      ingredient: ingredients.name,
      reference: ingredients.reference,
      range: ingredients.range,
      packQuantity: ingredients.packQuantity,
      packUnit: ingredients.packUnit,
      unit: ingredients.unit,
      depotId: depots.id,
      depot: depots.name,
      price: ingredientPrices.pricePerUnit,
      effectiveDate: ingredientPrices.effectiveDate,
    })
    .from(ingredientPrices)
    .innerJoin(ingredients, eq(ingredientPrices.ingredientId, ingredients.id))
    .innerJoin(depots, eq(ingredientPrices.depotId, depots.id))
    .where(eq(ingredients.isActive, true))
    .orderBy(
      asc(ingredients.name),
      asc(depots.name),
      desc(ingredientPrices.effectiveDate),
      desc(ingredientPrices.createdAt)
    );

  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    if (row.effectiveDate > today) continue;
    const key = `${row.ingredientId}:${row.depotId}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  return [...groups.values()].map(([current, previous]) => ({
    ...current,
    previousPrice: previous?.price ?? null,
    // Ratio d'affichage seulement (les tarifs restent des strings).
    changePct:
      previous && Number(previous.price) !== 0
        ? Math.round(
            ((Number(current.price) - Number(previous.price)) /
              Number(previous.price)) *
              1000
          ) / 10
        : null,
  }));
}
