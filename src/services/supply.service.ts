import "server-only";

import { and, asc, desc, eq, gte, inArray, lte, ne, sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  depots,
  followUps,
  ingredientPrices,
  ingredients,
  inventoryCounts,
  inventoryLines,
  inventoryRounds,
  menuItems,
  packagingChanges,
  productSales,
  products,
  recipeItems,
  statSends,
  statSuppliers,
  stockouts,
  supplyCampaigns,
  supplyOrderLines,
  supplyOrders,
} from "@/db/schema";
import { auditedDelete, auditedInsert, auditedUpdate } from "@/lib/db/audited";
import { assertCan } from "@/lib/authz/guards";
import type { SessionUser } from "@/lib/auth/session";
import { todayParis } from "@/lib/dates";
import { costUnit, toTenThousandths } from "@/lib/foodcost";
import {
  analyseStock,
  quarterRange,
  toMilli,
  type StockAnalysis,
} from "@/lib/supply";
import { setIngredientPrice, setPackaging } from "@/services/foodcost.service";

// Pôle Fournisseurs (étape 62) : relation DPS, commandes, inventaires des
// dépôts, ruptures, packaging, calendriers, comptes rendus et statistiques
// trimestrielles aux fournisseurs.

type Order = typeof supplyOrders.$inferSelect;
type Article = typeof ingredients.$inferSelect;
export type SupplyCategory = Article["category"];
export type FollowUpType = (typeof followUps.$inferSelect)["type"];

const QUANTITY_RE = /^\d+(?:\.\d{1,3})?$/;

function assertQuantity(quantity: string) {
  if (!QUANTITY_RE.test(quantity)) {
    throw new Error("Quantité invalide (ex. 12 ou 12,5).");
  }
}

// ── Dépôts & articles ────────────────────────────────────────────

export async function listSupplyDepots(actor: SessionUser) {
  assertCan(actor, "supply:read");
  return db.query.depots.findMany({
    where: eq(depots.isActive, true),
    orderBy: [desc(depots.isCentral), asc(depots.code)],
  });
}

export async function updateDepotContact(
  actor: SessionUser,
  id: string,
  patch: {
    contactName: string | null;
    contactPhone: string | null;
    isCentral: boolean;
  }
) {
  assertCan(actor, "supply:write");
  return auditedUpdate({ id: actor.id }, depots, id, patch);
}

export async function listArticles(
  actor: SessionUser,
  options: { includeInactive?: boolean } = {}
) {
  assertCan(actor, "supply:read");
  return db.query.ingredients.findMany({
    where: options.includeInactive ? undefined : eq(ingredients.isActive, true),
    orderBy: [asc(ingredients.category), asc(ingredients.name)],
  });
}

export async function createArticle(
  actor: SessionUser,
  input: {
    name: string;
    unit: Article["unit"];
    category: SupplyCategory;
    reference: string | null;
  }
) {
  assertCan(actor, "supply:write");
  const name = input.name.trim();
  if (!name) throw new Error("Le nom de l'article est obligatoire.");
  const existing = await db.query.ingredients.findFirst({
    where: eq(ingredients.name, name),
  });
  if (existing) throw new Error(`L'article « ${name} » existe déjà.`);
  return auditedInsert({ id: actor.id }, ingredients, { ...input, name });
}

export async function updateArticle(
  actor: SessionUser,
  id: string,
  patch: {
    reference?: string | null;
    category?: SupplyCategory;
    isActive?: boolean;
  }
) {
  assertCan(actor, "supply:write");
  // Un article réactivé n'est plus « remplacé ».
  return auditedUpdate({ id: actor.id }, ingredients, id, {
    ...patch,
    ...(patch.isActive ? { replacedById: null } : {}),
  });
}

export async function replaceArticle(
  actor: SessionUser,
  id: string,
  replacementId: string
) {
  assertCan(actor, "supply:write");
  if (id === replacementId) {
    throw new Error("Un article ne peut pas se remplacer lui-même.");
  }
  const replacement = await db.query.ingredients.findFirst({
    where: eq(ingredients.id, replacementId),
  });
  if (!replacement?.isActive) throw new Error("Article remplaçant introuvable.");
  return auditedUpdate({ id: actor.id }, ingredients, id, {
    isActive: false,
    replacedById: replacementId,
  });
}

// ── Commandes à DPS et dispatch vers les dépôts ──────────────────

export async function listOrders(
  actor: SessionUser,
  filters: { category?: SupplyCategory; kind?: Order["kind"] } = {}
) {
  assertCan(actor, "supply:read");
  return db.query.supplyOrders.findMany({
    where: and(
      filters.category ? eq(supplyOrders.category, filters.category) : undefined,
      filters.kind ? eq(supplyOrders.kind, filters.kind) : undefined
    ),
    with: { depot: true, lines: { with: { ingredient: true } } },
    orderBy: [desc(supplyOrders.orderDate), desc(supplyOrders.createdAt)],
    limit: 200,
  });
}

export async function createOrder(
  actor: SessionUser,
  input: {
    kind: Order["kind"];
    category: SupplyCategory;
    supplier: string;
    depotId: string | null;
    campaignId: string | null;
    orderDate: string;
    expectedDate: string | null;
    notes: string | null;
    lines: { ingredientId: string; quantity: string }[];
  }
) {
  assertCan(actor, "supply:write");
  const { lines, ...values } = input;
  if (lines.length === 0) throw new Error("Ajoutez au moins un article.");
  lines.forEach((l) => assertQuantity(l.quantity));
  if (values.kind === "DISPATCH" && !values.depotId) {
    throw new Error("Choisissez le dépôt destinataire du dispatch.");
  }
  if (values.expectedDate && values.expectedDate < values.orderDate) {
    throw new Error("La livraison prévue précède la date de commande.");
  }
  const order = await auditedInsert({ id: actor.id }, supplyOrders, {
    ...values,
    createdById: actor.id,
  });
  for (const line of lines) {
    await auditedInsert({ id: actor.id }, supplyOrderLines, {
      ...line,
      orderId: order.id,
    });
  }
  return order;
}

export async function setOrderStatus(
  actor: SessionUser,
  id: string,
  status: Order["status"],
  today = todayParis()
) {
  assertCan(actor, "supply:write");
  return auditedUpdate({ id: actor.id }, supplyOrders, id, {
    status,
    deliveredDate: status === "LIVREE" ? today : null,
  });
}

// ── Inventaires des dépôts ───────────────────────────────────────

export async function createRound(
  actor: SessionUser,
  input: { title: string; dueDate: string; ingredientIds: string[] }
) {
  assertCan(actor, "supply:write");
  if (input.ingredientIds.length === 0) {
    throw new Error("Sélectionnez au moins un article à compter.");
  }
  return auditedInsert({ id: actor.id }, inventoryRounds, {
    ...input,
    createdById: actor.id,
  });
}

export async function listRounds(actor: SessionUser) {
  assertCan(actor, "supply:read");
  return db.query.inventoryRounds.findMany({
    with: { counts: true },
    orderBy: [desc(inventoryRounds.dueDate), desc(inventoryRounds.createdAt)],
    limit: 48,
  });
}

export async function getRound(actor: SessionUser, id: string) {
  assertCan(actor, "supply:read");
  return db.query.inventoryRounds.findFirst({
    where: eq(inventoryRounds.id, id),
    with: { counts: { with: { lines: true } } },
  });
}

export async function saveCount(
  actor: SessionUser,
  input: {
    roundId: string;
    depotId: string;
    countedOn: string;
    lines: { ingredientId: string; quantity: string }[];
  }
) {
  assertCan(actor, "supply:write");
  const round = await db.query.inventoryRounds.findFirst({
    where: eq(inventoryRounds.id, input.roundId),
  });
  if (!round) throw new Error("Inventaire introuvable.");
  if (input.countedOn > todayParis()) {
    throw new Error("La date de comptage ne peut pas être dans le futur.");
  }
  const lines = input.lines.filter((l) =>
    round.ingredientIds.includes(l.ingredientId)
  );
  if (lines.length === 0) throw new Error("Saisissez au moins une quantité.");
  lines.forEach((l) => assertQuantity(l.quantity));

  const existing = await db.query.inventoryCounts.findFirst({
    where: and(
      eq(inventoryCounts.roundId, input.roundId),
      eq(inventoryCounts.depotId, input.depotId)
    ),
    with: { lines: true },
  });
  const count = existing
    ? await auditedUpdate({ id: actor.id }, inventoryCounts, existing.id, {
        countedOn: input.countedOn,
      })
    : await auditedInsert({ id: actor.id }, inventoryCounts, {
        roundId: input.roundId,
        depotId: input.depotId,
        countedOn: input.countedOn,
        createdById: actor.id,
      });
  // Ressaisie : les quantités envoyées remplacent les précédentes.
  for (const line of lines) {
    const current = existing?.lines.find((l) => l.ingredientId === line.ingredientId);
    if (current) {
      await auditedUpdate({ id: actor.id }, inventoryLines, current.id, {
        quantity: line.quantity,
      });
    } else {
      await auditedInsert({ id: actor.id }, inventoryLines, {
        ...line,
        countId: count.id,
      });
    }
  }
  return count;
}

export type StockRow = StockAnalysis & {
  depotId: string;
  depot: string;
  ingredientId: string;
  article: string;
  countedOn: string;
};

// Dernier état connu par dépôt × article, avec la consommation constatée
// depuis le comptage précédent (livraisons et dispatchs compris).
export async function getStockAnalysis(actor: SessionUser): Promise<StockRow[]> {
  assertCan(actor, "supply:read");
  const rows = await db
    .select({
      depotId: depots.id,
      depot: depots.name,
      isCentral: depots.isCentral,
      ingredientId: ingredients.id,
      article: ingredients.name,
      quantity: inventoryLines.quantity,
      countedOn: inventoryCounts.countedOn,
    })
    .from(inventoryLines)
    .innerJoin(inventoryCounts, eq(inventoryLines.countId, inventoryCounts.id))
    .innerJoin(depots, eq(inventoryCounts.depotId, depots.id))
    .innerJoin(ingredients, eq(inventoryLines.ingredientId, ingredients.id))
    .orderBy(
      asc(depots.name),
      asc(ingredients.name),
      desc(inventoryCounts.countedOn),
      desc(inventoryCounts.createdAt)
    );

  const latest = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = `${row.depotId}:${row.ingredientId}`;
    const list = latest.get(key) ?? [];
    if (list.length < 2) list.push(row);
    latest.set(key, list);
  }

  const movements = await db
    .select({
      kind: supplyOrders.kind,
      depotId: supplyOrders.depotId,
      date: supplyOrders.deliveredDate,
      ingredientId: supplyOrderLines.ingredientId,
      quantity: supplyOrderLines.quantity,
    })
    .from(supplyOrderLines)
    .innerJoin(supplyOrders, eq(supplyOrderLines.orderId, supplyOrders.id))
    .where(eq(supplyOrders.status, "LIVREE"));

  return [...latest.values()].map(([current, previous]) => {
    let received = 0;
    let sent = 0;
    for (const m of movements) {
      if (m.ingredientId !== current.ingredientId || !previous || !m.date) continue;
      if (m.date <= previous.countedOn || m.date > current.countedOn) continue;
      const toCentral = m.kind === "COMMANDE" && m.depotId === null;
      if (m.depotId === current.depotId || (current.isCentral && toCentral)) {
        received += toMilli(m.quantity);
      } else if (current.isCentral && m.kind === "DISPATCH") {
        sent += toMilli(m.quantity);
      }
    }
    return {
      depotId: current.depotId,
      depot: current.depot,
      ingredientId: current.ingredientId,
      article: current.article,
      countedOn: current.countedOn,
      ...analyseStock({
        current: current.quantity,
        countedOn: current.countedOn,
        previous: previous ?? null,
        received,
        sent,
      }),
    };
  });
}

// ── Ruptures ─────────────────────────────────────────────────────

export async function listStockouts(actor: SessionUser) {
  assertCan(actor, "supply:read");
  return db.query.stockouts.findMany({
    with: { ingredient: true, depot: true },
    // Les ruptures en cours d'abord.
    orderBy: [
      sql`${stockouts.resolvedDate} is not null`,
      desc(stockouts.startDate),
    ],
    limit: 200,
  });
}

export async function createStockout(
  actor: SessionUser,
  input: {
    ingredientId: string;
    depotId: string | null;
    startDate: string;
    expectedDate: string | null;
    notes: string | null;
  }
) {
  assertCan(actor, "supply:write");
  return auditedInsert({ id: actor.id }, stockouts, {
    ...input,
    createdById: actor.id,
  });
}

export async function updateStockout(
  actor: SessionUser,
  id: string,
  patch: { expectedDate?: string | null; resolvedDate?: string | null }
) {
  assertCan(actor, "supply:write");
  return auditedUpdate({ id: actor.id }, stockouts, id, patch);
}

// ── Évolution du packaging ───────────────────────────────────────

export async function listPackaging(actor: SessionUser) {
  assertCan(actor, "supply:read");
  return db.query.packagingChanges.findMany({
    orderBy: [asc(packagingChanges.status), asc(packagingChanges.targetDate)],
  });
}

export async function createPackaging(
  actor: SessionUser,
  input: { title: string; targetDate: string | null; notes: string | null }
) {
  assertCan(actor, "supply:write");
  return auditedInsert({ id: actor.id }, packagingChanges, {
    ...input,
    createdById: actor.id,
  });
}

export async function updatePackaging(
  actor: SessionUser,
  id: string,
  patch: {
    status: (typeof packagingChanges.$inferSelect)["status"];
    targetDate: string | null;
    notes: string | null;
  }
) {
  assertCan(actor, "supply:write");
  return auditedUpdate({ id: actor.id }, packagingChanges, id, patch);
}

// ── Calendriers d'approvisionnement ──────────────────────────────

type Campaign = typeof supplyCampaigns.$inferSelect;

export async function listCampaigns(actor: SessionUser, type: Campaign["type"]) {
  assertCan(actor, "supply:read");
  const rows = await db.query.supplyCampaigns.findMany({
    where: eq(supplyCampaigns.type, type),
    orderBy: [desc(supplyCampaigns.startDate)],
  });
  const ids = rows.map((r) => r.id);
  const dispatches = ids.length
    ? await db.query.supplyOrders.findMany({
        where: and(
          inArray(supplyOrders.campaignId, ids),
          eq(supplyOrders.kind, "DISPATCH")
        ),
        with: { depot: true, lines: true },
      })
    : [];
  return rows.map((row) => {
    const byDepot = new Map<string, number>();
    for (const order of dispatches) {
      if (order.campaignId !== row.id || order.status === "ANNULEE") continue;
      const name = order.depot?.name ?? "—";
      const total = order.lines.reduce((s, l) => s + toMilli(l.quantity), 0);
      byDepot.set(name, (byDepot.get(name) ?? 0) + total);
    }
    const dispatched = [...byDepot.values()].reduce((s, v) => s + v, 0);
    return {
      ...row,
      byDepot: [...byDepot].map(([depot, milli]) => ({ depot, milli })),
      // Reste à répartir, en millièmes (null sans quantité commandée).
      remaining: row.quantity === null ? null : row.quantity * 1000 - dispatched,
    };
  });
}

export async function createCampaign(
  actor: SessionUser,
  input: {
    type: Campaign["type"];
    title: string;
    startDate: string;
    orderDate: string | null;
    packDate: string | null;
    dispatchDate: string | null;
    quantity: number | null;
    notes: string | null;
  }
) {
  assertCan(actor, "supply:write");
  return auditedInsert({ id: actor.id }, supplyCampaigns, {
    ...input,
    createdById: actor.id,
  });
}

export async function setCampaignStatus(
  actor: SessionUser,
  id: string,
  status: Campaign["status"]
) {
  assertCan(actor, "supply:write");
  return auditedUpdate({ id: actor.id }, supplyCampaigns, id, { status });
}

// ── Visites, réunions, échanges et points hebdomadaires ──────────

export async function listFollowUps(actor: SessionUser, type: FollowUpType) {
  assertCan(actor, "supply:read");
  return db.query.followUps.findMany({
    where: eq(followUps.type, type),
    with: { depot: true },
    orderBy: [desc(followUps.date), desc(followUps.createdAt)],
    limit: 100,
  });
}

export async function createFollowUp(
  actor: SessionUser,
  input: {
    type: FollowUpType;
    date: string;
    title: string;
    participants: string | null;
    notes: string | null;
    actions: string | null;
    depotId: string | null;
  }
) {
  assertCan(actor, "supply:write");
  return auditedInsert({ id: actor.id }, followUps, {
    ...input,
    createdById: actor.id,
  });
}

export async function deleteFollowUp(actor: SessionUser, id: string) {
  assertCan(actor, "supply:write");
  return auditedDelete({ id: actor.id }, followUps, id);
}

// ── Statistiques trimestrielles aux fournisseurs ─────────────────

export async function listStatSuppliers(actor: SessionUser, quarter: string) {
  assertCan(actor, "supply:read");
  const [suppliers, sends] = await Promise.all([
    db.query.statSuppliers.findMany({ orderBy: [asc(statSuppliers.name)] }),
    db.query.statSends.findMany({ where: eq(statSends.quarter, quarter) }),
  ]);
  return Promise.all(
    suppliers.map(async (supplier) => ({
      ...supplier,
      sentOn: sends.find((s) => s.supplierId === supplier.id)?.sentOn ?? null,
      rows: await quarterSales(supplier.productIds, quarter),
    }))
  );
}

// Quantités vendues (réseau) des produits d'un fournisseur sur un trimestre.
async function quarterSales(productIds: string[], quarter: string) {
  if (productIds.length === 0) return [];
  const { from, to } = quarterRange(quarter);
  return db
    .select({
      code: products.code,
      name: products.name,
      quantity: sql<number>`coalesce(sum(${productSales.quantity}), 0)::int`,
    })
    .from(products)
    .leftJoin(
      productSales,
      and(
        eq(productSales.productId, products.id),
        gte(productSales.date, from),
        lte(productSales.date, to)
      )
    )
    .where(inArray(products.id, productIds))
    .groupBy(products.id)
    .orderBy(asc(products.name));
}

export async function listStatProducts(actor: SessionUser) {
  assertCan(actor, "supply:read");
  return db.query.products.findMany({
    where: eq(products.isActive, true),
    columns: { id: true, name: true },
    orderBy: [asc(products.name)],
  });
}

export async function createStatSupplier(
  actor: SessionUser,
  input: { name: string; email: string | null; productIds: string[] }
) {
  assertCan(actor, "supply:write");
  if (input.productIds.length === 0) {
    throw new Error("Sélectionnez les produits de ce fournisseur.");
  }
  return auditedInsert({ id: actor.id }, statSuppliers, {
    ...input,
    createdById: actor.id,
  });
}

export async function markStatsSent(
  actor: SessionUser,
  supplierId: string,
  quarter: string,
  today = todayParis()
) {
  assertCan(actor, "supply:write");
  quarterRange(quarter);
  const existing = await db.query.statSends.findFirst({
    where: and(eq(statSends.supplierId, supplierId), eq(statSends.quarter, quarter)),
  });
  if (existing) return existing;
  return auditedInsert({ id: actor.id }, statSends, {
    supplierId,
    quarter,
    sentOn: today,
    createdById: actor.id,
  });
}

// Fiche complète d'un article (étape 65) : identité, unité, contenance et, si
// saisi, nouveau prix. Tout est vérifié avant la première écriture.
export async function updateArticleSheet(
  actor: SessionUser,
  id: string,
  input: {
    name: string;
    reference: string | null;
    range: string | null;
    supplierLabel: string | null;
    category: SupplyCategory;
    unit: Article["unit"];
    pack: { quantity: string; unit: "PIECE" | "KG" | "L" } | null;
    // depotId null = tous les dépôts actifs.
    price: { amount: string; depotId: string | null; effectiveDate: string } | null;
  }
) {
  assertCan(actor, "supply:write");
  assertCan(actor, "foodcost:write");
  const article = await db.query.ingredients.findFirst({
    where: eq(ingredients.id, id),
  });
  if (!article) throw new Error("Article introuvable.");

  const name = input.name.trim();
  if (!name) throw new Error("Le nom de l'article est obligatoire.");
  const others = await db.query.ingredients.findMany({
    columns: { id: true, name: true },
    where: ne(ingredients.id, id),
  });
  if (others.some((o) => o.name.toLowerCase() === name.toLowerCase())) {
    throw new Error(`L'article « ${name} » existe déjà.`);
  }

  const pack = input.unit === "COLIS" ? input.pack : null;
  if (pack && toTenThousandths(pack.quantity) <= BigInt(0)) {
    throw new Error("La quantité par colis doit être positive.");
  }
  const unitChanged = input.unit !== article.unit;
  const before = costUnit(article);
  const after = pack?.unit ?? input.unit;
  const [used, priced] = await Promise.all([
    Promise.all([
      db.$count(recipeItems, eq(recipeItems.ingredientId, id)),
      db.$count(menuItems, eq(menuItems.ingredientId, id)),
    ]).then(([a, b]) => a + b > 0),
    db.$count(ingredientPrices, eq(ingredientPrices.ingredientId, id)),
  ]);
  // Seul changement sans risque pour les recettes : préciser la contenance
  // d'un colis (les quantités sont alors converties).
  const firstPack = !unitChanged && before === "COLIS" && pack !== null;
  if (used && before !== after && !firstPack) {
    throw new Error(
      `« ${article.name} » est utilisé dans des recettes : retirez-le avant de changer son unité.`
    );
  }
  if (unitChanged && priced > 0 && !(input.price && !input.price.depotId)) {
    throw new Error(
      "Vous changez l'unité d'achat : saisissez aussi le nouveau prix, pour tous les dépôts."
    );
  }

  let targets: { id: string }[] = [];
  if (input.price) {
    targets = await db.query.depots.findMany({
      where: input.price.depotId
        ? eq(depots.id, input.price.depotId)
        : eq(depots.isActive, true),
    });
    if (targets.length === 0) throw new Error("Aucun dépôt pour ce prix.");
  }

  const samePack =
    (pack === null && article.packQuantity === null) ||
    (pack !== null &&
      article.packQuantity !== null &&
      article.packUnit === pack.unit &&
      toTenThousandths(article.packQuantity) === toTenThousandths(pack.quantity));
  if (!unitChanged && !samePack) await setPackaging(actor, id, pack);

  await auditedUpdate({ id: actor.id }, ingredients, id, {
    name,
    reference: input.reference,
    range: input.range,
    supplierLabel: input.supplierLabel,
    category: input.category,
    ...(unitChanged
      ? {
          unit: input.unit,
          packQuantity: pack?.quantity ?? null,
          packUnit: pack?.unit ?? null,
        }
      : {}),
  });

  if (input.price) {
    for (const depot of targets) {
      await setIngredientPrice(actor, {
        ingredientId: id,
        depotId: depot.id,
        pricePerUnit: input.price.amount,
        effectiveDate: input.price.effectiveDate,
      });
    }
  }
}
