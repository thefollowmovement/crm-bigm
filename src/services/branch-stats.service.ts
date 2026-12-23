import "server-only";

import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { branchDailyStats, stores } from "@/db/schema";
import { auditedInsert, auditedUpdate } from "@/lib/db/audited";
import {
  ForbiddenError,
  accessibleStoreIds,
  assertCan,
} from "@/lib/authz/guards";
import type { SessionUser } from "@/lib/auth/session";
import { todayParis } from "@/lib/dates";

// Suivi quotidien des succursales (SUC-01) : CA, tickets, panier moyen.

export async function listSuccursales(actor: SessionUser) {
  const ids = await accessibleStoreIds(actor);
  if (ids !== null && ids.length === 0) return [];
  return db.query.stores.findMany({
    where: and(
      eq(stores.type, "SUCCURSALE"),
      ids === null ? undefined : inArray(stores.id, ids)
    ),
    columns: { id: true, code: true, name: true, status: true },
    orderBy: [asc(stores.code)],
  });
}

// Garde commune : la boutique existe, est une succursale et est accessible.
export async function assertSuccursale(actor: SessionUser, storeId: string) {
  const store = (await listSuccursales(actor)).find((s) => s.id === storeId);
  if (!store) throw new ForbiddenError("Succursale introuvable.");
  return store;
}

export async function saveDailyStat(
  actor: SessionUser,
  input: { storeId: string; date: string; revenue: string; tickets: number }
) {
  assertCan(actor, "branch:operate");
  await assertSuccursale(actor, input.storeId);
  if (input.date > todayParis()) {
    throw new Error("La date ne peut pas être dans le futur.");
  }
  if (!Number.isInteger(input.tickets) || input.tickets < 0) {
    throw new Error("Nombre de tickets invalide.");
  }
  const existing = await db.query.branchDailyStats.findFirst({
    where: and(
      eq(branchDailyStats.storeId, input.storeId),
      eq(branchDailyStats.date, input.date)
    ),
  });
  // Ressaisir un jour corrige la ligne existante.
  if (existing) {
    return auditedUpdate({ id: actor.id }, branchDailyStats, existing.id, {
      revenue: input.revenue,
      tickets: input.tickets,
    });
  }
  return auditedInsert({ id: actor.id }, branchDailyStats, {
    ...input,
    createdById: actor.id,
  });
}

// Totaux par jour ou par semaine (lundi) et par succursale. Le panier moyen
// est dérivé en SQL.
export async function getPerformances(
  actor: SessionUser,
  filters: {
    period: "jour" | "semaine";
    from: string;
    to: string;
    storeId?: string | null;
  }
) {
  assertCan(actor, "branch:operate");
  const ids = (await listSuccursales(actor))
    .map((s) => s.id)
    .filter((id) => !filters.storeId || id === filters.storeId);
  if (ids.length === 0) return [];
  const periodStart =
    filters.period === "semaine"
      ? sql<string>`to_char(date_trunc('week', ${branchDailyStats.date}), 'YYYY-MM-DD')`
      : sql<string>`to_char(${branchDailyStats.date}, 'YYYY-MM-DD')`;
  return db
    .select({
      periodStart,
      storeId: branchDailyStats.storeId,
      code: stores.code,
      name: stores.name,
      days: sql<number>`count(*)::int`,
      revenue: sql<string>`sum(${branchDailyStats.revenue})::numeric(12,2)::text`,
      tickets: sql<number>`sum(${branchDailyStats.tickets})::int`,
      basket: sql<
        string | null
      >`(sum(${branchDailyStats.revenue}) / nullif(sum(${branchDailyStats.tickets}), 0))::numeric(12,2)::text`,
    })
    .from(branchDailyStats)
    .innerJoin(stores, eq(branchDailyStats.storeId, stores.id))
    .where(
      and(
        inArray(branchDailyStats.storeId, ids),
        gte(branchDailyStats.date, filters.from),
        lte(branchDailyStats.date, filters.to)
      )
    )
    .groupBy(periodStart, branchDailyStats.storeId, stores.code, stores.name)
    .orderBy(desc(periodStart), asc(stores.code));
}
