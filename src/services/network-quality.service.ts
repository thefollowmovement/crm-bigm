import "server-only";

import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  acctInvoices,
  acctStructures,
  actionPlans,
  auditItems,
  customerRatings,
  fileAttachments,
  legalCases,
  mysteryVisits,
  storeVisits,
  stores,
} from "@/db/schema";
import { auditedDelete, auditedInsert } from "@/lib/db/audited";
import { assertCan } from "@/lib/authz/guards";
import type { SessionUser } from "@/lib/auth/session";
import { saveUpload } from "@/lib/files/storage";
import { todayParis } from "@/lib/dates";
import { fromCents, toCents } from "@/lib/money";
import { computeAuditScore } from "@/services/visits.service";

// Réseau en exploitation (arborescence DG, étape 55) : visites mystère
// Qualimetrie, notes clients et franchisés en alerte.

// ── Seuils d'alerte (variables d'environnement) ──────────────────

function envThreshold(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}
export const mysteryScoreMin = () => envThreshold("MYSTERY_SCORE_MIN", 75);
export const customerRatingMin = () => envThreshold("CUSTOMER_RATING_MIN", 4);
export const auditScoreMin = () => envThreshold("AUDIT_SCORE_MIN", 70);

// ── Visites mystère ──────────────────────────────────────────────

export async function listMysteryVisits(actor: SessionUser, limit = 300) {
  assertCan(actor, "network:read");
  const rows = await db.query.mysteryVisits.findMany({
    orderBy: [desc(mysteryVisits.visitDate), desc(mysteryVisits.createdAt)],
    limit,
    with: { store: { columns: { id: true, code: true, name: true } } },
  });
  const ids = rows.map((r) => r.id);
  const files = ids.length
    ? await db.query.fileAttachments.findMany({
        where: and(
          eq(fileAttachments.entityType, "MYSTERY_VISIT"),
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

export async function createMysteryVisit(
  actor: SessionUser,
  input: {
    storeId: string;
    visitDate: string;
    score: string;
    comment: string | null;
    file: File | null;
  }
) {
  assertCan(actor, "network:write");
  if (toCents(input.score) < 0 || toCents(input.score) > 10_000) {
    throw new Error("La note doit être comprise entre 0 et 100.");
  }
  const { file, ...values } = input;
  const row = await auditedInsert({ id: actor.id }, mysteryVisits, {
    ...values,
    createdById: actor.id,
  });
  if (file) {
    await saveUpload(actor, file, {
      entityType: "MYSTERY_VISIT",
      entityId: row.id,
    });
  }
  return row;
}

export async function deleteMysteryVisit(actor: SessionUser, id: string) {
  assertCan(actor, "network:write");
  await auditedDelete({ id: actor.id }, mysteryVisits, id);
}

// ── Notes clients ────────────────────────────────────────────────

export async function listCustomerRatings(actor: SessionUser, limit = 1000) {
  assertCan(actor, "network:read");
  return db.query.customerRatings.findMany({
    orderBy: [desc(customerRatings.recordedOn), desc(customerRatings.createdAt)],
    limit,
    with: { store: { columns: { id: true, code: true, name: true } } },
  });
}

export async function createCustomerRating(
  actor: SessionUser,
  input: {
    storeId: string;
    source: (typeof customerRatings.$inferInsert)["source"];
    rating: string;
    reviewCount: number | null;
    recordedOn: string;
    comment: string | null;
  }
) {
  assertCan(actor, "network:write");
  if (toCents(input.rating) < 0 || toCents(input.rating) > 500) {
    throw new Error("La note doit être comprise entre 0 et 5.");
  }
  return auditedInsert({ id: actor.id }, customerRatings, {
    ...input,
    createdById: actor.id,
  });
}

export async function deleteCustomerRating(actor: SessionUser, id: string) {
  assertCan(actor, "network:write");
  await auditedDelete({ id: actor.id }, customerRatings, id);
}

// Dernier relevé par boutique et par source (les lignes arrivent déjà triées
// de la plus récente à la plus ancienne).
export function latestRatings<
  T extends { storeId: string; source: string; rating: string },
>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = `${row.storeId}:${row.source}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Moyenne en centièmes (arrondie) d'une liste de notes « 4.20 ».
export function averageRating(ratings: string[]): string | null {
  if (ratings.length === 0) return null;
  const sum = ratings.reduce((acc, r) => acc + toCents(r), 0);
  return fromCents(Math.round(sum / ratings.length));
}

// ── Franchisés en alerte ─────────────────────────────────────────

export type StoreAlertReason = {
  kind: "IMPAYE" | "MYSTERE" | "NOTE" | "AUDIT" | "JURIDIQUE" | "PLAN";
  label: string;
};

export type StoreAlert = {
  storeId: string;
  code: string;
  name: string;
  franchisee: string | null;
  reasons: StoreAlertReason[];
};

// Calcul pur de la liste (aucune permission vérifiée ici) : partagé entre la
// page « Franchisés en alerte » et les alertes du tableau de bord DG.
export async function computeStoreAlerts(
  today = todayParis()
): Promise<StoreAlert[]> {
  const storeRows = await db.query.stores.findMany({
    where: and(eq(stores.type, "FRANCHISE"), ne(stores.status, "FERMEE")),
    with: { franchisee: { columns: { companyName: true } } },
    orderBy: [asc(stores.code)],
  });
  if (storeRows.length === 0) return [];

  const [unpaid, mystery, ratings, audits, cases, plans] = await Promise.all([
    db
      .select({
        storeId: acctStructures.storeId,
        amountTTC: acctInvoices.amountTTC,
        status: acctInvoices.status,
        dueDate: acctInvoices.dueDate,
      })
      .from(acctInvoices)
      .innerJoin(acctStructures, eq(acctInvoices.structureId, acctStructures.id))
      .where(
        and(
          eq(acctInvoices.accountClass, "PRODUIT"),
          ne(acctInvoices.status, "PAYEE"),
          ne(acctInvoices.status, "ANNULEE")
        )
      ),
    db.query.mysteryVisits.findMany({
      orderBy: [desc(mysteryVisits.visitDate), desc(mysteryVisits.createdAt)],
    }),
    db.query.customerRatings.findMany({
      orderBy: [desc(customerRatings.recordedOn), desc(customerRatings.createdAt)],
    }),
    db.query.storeVisits.findMany({
      where: and(
        eq(storeVisits.type, "AUDIT"),
        eq(storeVisits.status, "FINALISEE")
      ),
      orderBy: [desc(storeVisits.visitDate)],
      columns: { id: true, storeId: true, visitDate: true },
    }),
    db.query.legalCases.findMany({ where: ne(legalCases.status, "CLOS") }),
    db.query.actionPlans.findMany({
      where: inArray(actionPlans.status, ["A_FAIRE", "EN_COURS"]),
      columns: { storeId: true, dueDate: true },
    }),
  ]);

  // Dernier audit finalisé de chaque boutique, puis ses points.
  const lastAudit = new Map<string, string>();
  for (const audit of audits) {
    if (!lastAudit.has(audit.storeId)) lastAudit.set(audit.storeId, audit.id);
  }
  const auditIds = [...lastAudit.values()];
  const items = auditIds.length
    ? await db.query.auditItems.findMany({
        where: inArray(auditItems.visitId, auditIds),
        with: { criterion: { columns: { maxScore: true } } },
      })
    : [];

  const latest = latestRatings(ratings);

  return storeRows.flatMap((store) => {
    const reasons: StoreAlertReason[] = [];

    const overdue = unpaid.filter(
      (u) =>
        u.storeId === store.id &&
        (u.status === "IMPAYEE" ||
          u.status === "EN_RETARD" ||
          (u.dueDate !== null && u.dueDate < today))
    );
    if (overdue.length > 0) {
      const cents = overdue.reduce((acc, u) => acc + toCents(u.amountTTC), 0);
      if (cents > 0) {
        reasons.push({
          kind: "IMPAYE",
          label: `${overdue.length} impayé${overdue.length > 1 ? "s" : ""} (${fromCents(cents).replace(".", ",")} € TTC)`,
        });
      }
    }

    const lastMystery = mystery.find((m) => m.storeId === store.id);
    if (lastMystery && Number(lastMystery.score) < mysteryScoreMin()) {
      reasons.push({
        kind: "MYSTERE",
        label: `Visite mystère à ${Number(lastMystery.score)}/100`,
      });
    }

    const average = averageRating(
      latest.filter((r) => r.storeId === store.id).map((r) => r.rating)
    );
    if (average !== null && Number(average) < customerRatingMin()) {
      reasons.push({
        kind: "NOTE",
        label: `Note clients ${average.replace(".", ",")}/5`,
      });
    }

    const auditId = lastAudit.get(store.id);
    if (auditId) {
      const score = computeAuditScore(
        items
          .filter((i) => i.visitId === auditId)
          .map((i) => ({ score: i.score, maxScore: i.criterion.maxScore }))
      );
      if (score !== null && score < auditScoreMin()) {
        reasons.push({ kind: "AUDIT", label: `Dernier audit à ${score} %` });
      }
    }

    const openCases = cases.filter((c) => c.storeId === store.id);
    if (openCases.length > 0) {
      reasons.push({
        kind: "JURIDIQUE",
        label: `${openCases.length} dossier${openCases.length > 1 ? "s" : ""} juridique${openCases.length > 1 ? "s" : ""} ouvert${openCases.length > 1 ? "s" : ""}`,
      });
    }

    const latePlans = plans.filter(
      (p) => p.storeId === store.id && p.dueDate !== null && p.dueDate < today
    );
    if (latePlans.length > 0) {
      reasons.push({
        kind: "PLAN",
        label: `${latePlans.length} plan${latePlans.length > 1 ? "s" : ""} d'action en retard`,
      });
    }

    if (reasons.length === 0) return [];
    return [
      {
        storeId: store.id,
        code: store.code,
        name: store.name,
        franchisee: store.franchisee?.companyName ?? null,
        reasons,
      },
    ];
  });
}

export async function listStoreAlerts(actor: SessionUser) {
  assertCan(actor, "network:read");
  return computeStoreAlerts();
}
