import "server-only";

import { and, eq, gte, isNull, lt, lte, notInArray } from "drizzle-orm";

import { followUps, platformIncidents, stockouts, supplyOrders } from "@/db/schema";
import { db } from "@/lib/db/client";
import type { SessionUser } from "@/lib/auth/session";
import { assertCan } from "@/lib/authz/guards";
import { can } from "@/lib/authz/permissions";
import { addDaysIso, addMonthsIso, monthEndIso, todayParis } from "@/lib/dates";
import { DELIVERY_CHANNELS } from "@/lib/delivery";
import { fromCents, toCents } from "@/lib/money";
import * as delivery from "@/services/delivery.service";
import * as supply from "@/services/supply.service";

// Reporting à la direction (étape 62) : synthèse d'un mois, entièrement
// dérivée des écrans du pôle.

export async function getApproReporting(
  actor: SessionUser,
  month: string,
  today = todayParis()
) {
  assertCan(actor, "supply:read");
  const range = { from: `${month}-01`, to: monthEndIso(month) };
  const previousMonth = addMonthsIso(range.from, -1).slice(0, 7);

  // Comptages faits en base : les listes des écrans sont plafonnées.
  const followUpCount = (type: "VISITE_CENTRALE" | "REUNION_DPS") =>
    db.$count(
      followUps,
      and(
        eq(followUps.type, type),
        gte(followUps.date, range.from),
        lte(followUps.date, range.to)
      )
    );
  const [
    monthOrders,
    lateOrders,
    openStockouts,
    newStockouts,
    rounds,
    depots,
    visits,
    meetings,
  ] = await Promise.all([
    db.$count(
      supplyOrders,
      and(gte(supplyOrders.orderDate, range.from), lte(supplyOrders.orderDate, range.to))
    ),
    db.$count(
      supplyOrders,
      and(
        notInArray(supplyOrders.status, ["LIVREE", "ANNULEE"]),
        lt(supplyOrders.expectedDate, today)
      )
    ),
    db.query.stockouts.findMany({
      where: isNull(stockouts.resolvedDate),
      with: { ingredient: true },
    }),
    db.$count(
      stockouts,
      and(gte(stockouts.startDate, range.from), lte(stockouts.startDate, range.to))
    ),
    supply.listRounds(actor),
    supply.listSupplyDepots(actor),
    followUpCount("VISITE_CENTRALE"),
    followUpCount("REUNION_DPS"),
  ]);

  const dps = {
    orders: monthOrders,
    lateOrders,
    openStockouts,
    newStockouts,
    lateRounds: rounds.filter(
      (r) => r.dueDate < today && r.counts.length < depots.length
    ).length,
    visits,
    meetings,
  };

  if (!can(actor, "delivery:read")) return { month, dps, delivery: null };

  const previousRange = {
    from: `${previousMonth}-01`,
    to: addDaysIso(range.from, -1),
  };
  const monthIncidents = and(
    gte(platformIncidents.date, range.from),
    lte(platformIncidents.date, range.to)
  );
  const [current, previous, openIncidents, incidents, matrix] = await Promise.all([
    delivery.getPerformance(actor, range),
    delivery.getPerformance(actor, previousRange),
    db.$count(platformIncidents, eq(platformIncidents.status, "OUVERT")),
    db.query.platformIncidents.findMany({
      where: monthIncidents,
      columns: { refundAmount: true },
    }),
    delivery.getRestaurantMatrix(actor),
  ]);

  const total = (rows: typeof current, platform: string) => {
    const own = rows.filter((r) => r.platform === platform);
    return {
      revenue: fromCents(own.reduce((s, r) => s + toCents(r.revenue), 0)),
      orders: own.reduce((s, r) => s + r.orders, 0),
      cancellations: own.reduce((s, r) => s + r.cancellations, 0),
    };
  };

  return {
    month,
    dps,
    delivery: {
      platforms: DELIVERY_CHANNELS.map((platform) => ({
        platform,
        current: total(current, platform),
        previous: total(previous, platform),
        activeStores: matrix.filter((s) => s.channels[platform]?.status === "ACTIF")
          .length,
        suspendedStores: matrix.filter(
          (s) => s.channels[platform]?.status === "SUSPENDU"
        ).length,
      })),
      stores: matrix.length,
      openIncidents,
      monthIncidents: incidents.length,
      refunds: fromCents(
        incidents.reduce(
          (sum, i) => sum + (i.refundAmount ? toCents(i.refundAmount) : 0),
          0
        )
      ),
    },
  };
}
