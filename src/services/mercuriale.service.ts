// Mercuriale (étape 66) : fiche produit, historique des prix et versions.

import { asc, desc, eq, lte } from "drizzle-orm";

import {
  depots,
  ingredientPrices,
  ingredients,
  menuItems,
  mercurialeVersions,
  recipeItems,
} from "@/db/schema";
import { assertCan } from "@/lib/authz/guards";
import type { SessionUser } from "@/lib/auth/session";
import { todayParis } from "@/lib/dates";
import { db } from "@/lib/db/client";
import { auditedInsert } from "@/lib/db/audited";
import { toTenThousandths } from "@/lib/foodcost";
import {
  fingerprint,
  priceChangePct,
  type MercurialeSnapshotLine,
} from "@/lib/mercuriale-versions";
import { setIngredientPrice } from "@/services/foodcost.service";

// État de la mercuriale à une date : articles actifs et tarif en vigueur.
export async function snapshotMercuriale(
  actor: SessionUser,
  atDate = todayParis()
): Promise<MercurialeSnapshotLine[]> {
  assertCan(actor, "foodcost:read");
  const [articles, prices] = await Promise.all([
    db.query.ingredients.findMany({
      where: eq(ingredients.isActive, true),
      orderBy: [asc(ingredients.name)],
    }),
    db
      .selectDistinctOn([ingredientPrices.ingredientId, ingredientPrices.depotId], {
        ingredientId: ingredientPrices.ingredientId,
        depotId: ingredientPrices.depotId,
        depot: depots.name,
        price: ingredientPrices.pricePerUnit,
      })
      .from(ingredientPrices)
      .innerJoin(depots, eq(ingredientPrices.depotId, depots.id))
      .where(lte(ingredientPrices.effectiveDate, atDate))
      .orderBy(
        ingredientPrices.ingredientId,
        ingredientPrices.depotId,
        desc(ingredientPrices.effectiveDate)
      ),
  ]);
  return articles.flatMap((a): MercurialeSnapshotLine[] => {
    const base = {
      ingredientId: a.id,
      name: a.name,
      reference: a.reference,
      range: a.range,
      supplierLabel: a.supplierLabel,
      unit: a.unit,
      packQuantity: a.packQuantity,
      packUnit: a.packUnit,
    };
    const own = prices.filter((p) => p.ingredientId === a.id);
    return own.length === 0
      ? [{ ...base, depotId: null, depot: null, price: null }]
      : own.map((p) => ({ ...base, depotId: p.depotId, depot: p.depot, price: p.price }));
  });
}

export async function listVersions(actor: SessionUser) {
  assertCan(actor, "foodcost:read");
  const rows = await db.query.mercurialeVersions.findMany({
    orderBy: [desc(mercurialeVersions.number)],
    with: { createdBy: { columns: { firstName: true, lastName: true } } },
  });
  return rows.map((v) => ({
    id: v.id,
    number: v.number,
    label: v.label,
    createdAt: v.createdAt,
    author: `${v.createdBy.firstName} ${v.createdBy.lastName}`,
    articles: new Set(v.snapshot.map((l) => l.ingredientId)).size,
  }));
}

export async function getVersion(actor: SessionUser, id: string) {
  assertCan(actor, "foodcost:read");
  return db.query.mercurialeVersions.findFirst({
    where: eq(mercurialeVersions.id, id),
  });
}

// Enregistre l'état courant, sauf s'il est identique à la dernière version
// (ou si la mercuriale est vide) : retourne alors null.
export async function createVersion(
  actor: SessionUser,
  label: string,
  atDate = todayParis()
) {
  assertCan(actor, "supply:write");
  assertCan(actor, "foodcost:write");
  const snapshot = await snapshotMercuriale(actor, atDate);
  if (snapshot.length === 0) return null;
  const last = await db.query.mercurialeVersions.findFirst({
    orderBy: [desc(mercurialeVersions.number)],
  });
  if (last && fingerprint(last.snapshot) === fingerprint(snapshot)) return null;
  return auditedInsert({ id: actor.id }, mercurialeVersions, {
    number: (last?.number ?? 0) + 1,
    label,
    snapshot,
    createdById: actor.id,
  });
}

// Remet les tarifs d'une version, à partir d'aujourd'hui. L'état courant est
// d'abord enregistré ; aucun article n'est supprimé ni renommé.
export async function restoreVersionPrices(actor: SessionUser, id: string) {
  assertCan(actor, "supply:write");
  assertCan(actor, "foodcost:write");
  const version = await getVersion(actor, id);
  if (!version) throw new Error("Version introuvable.");
  await createVersion(actor, `Avant retour aux prix de la version ${version.number}`);

  const today = todayParis();
  const current = await snapshotMercuriale(actor, today);
  const byKey = new Map(current.map((l) => [`${l.ingredientId}:${l.depotId}`, l]));
  const units = new Map(current.map((l) => [l.ingredientId, l.unit]));
  let restored = 0;
  let skipped = 0;
  for (const line of version.snapshot) {
    if (!line.price || !line.depotId) continue;
    const unit = units.get(line.ingredientId);
    // Article arrêté, ou unité d'achat changée depuis : le prix n'a plus de sens.
    if (unit !== line.unit) {
      skipped++;
      continue;
    }
    const now = byKey.get(`${line.ingredientId}:${line.depotId}`)?.price;
    if (now && toTenThousandths(now) === toTenThousandths(line.price)) continue;
    await setIngredientPrice(actor, {
      ingredientId: line.ingredientId,
      depotId: line.depotId,
      pricePerUnit: line.price,
      effectiveDate: today,
    });
    restored++;
  }
  return { restored, skipped };
}

// Fiche produit : identité, tarifs par dépôt, historique et recettes liées.
export async function getProductSheet(actor: SessionUser, id: string) {
  assertCan(actor, "foodcost:read");
  const article = await db.query.ingredients.findFirst({
    where: eq(ingredients.id, id),
  });
  if (!article) return null;
  const [rows, recipes, menus] = await Promise.all([
    db
      .select({
        depotId: ingredientPrices.depotId,
        depot: depots.name,
        price: ingredientPrices.pricePerUnit,
        effectiveDate: ingredientPrices.effectiveDate,
      })
      .from(ingredientPrices)
      .innerJoin(depots, eq(ingredientPrices.depotId, depots.id))
      .where(eq(ingredientPrices.ingredientId, id))
      .orderBy(asc(depots.name), asc(ingredientPrices.effectiveDate)),
    db.query.recipeItems.findMany({
      where: eq(recipeItems.ingredientId, id),
      with: { recipe: { with: { product: { columns: { name: true } } } } },
    }),
    db.query.menuItems.findMany({
      where: eq(menuItems.ingredientId, id),
      with: { menu: { columns: { name: true } } },
    }),
  ]);

  // Variation calculée par rapport au tarif précédent du même dépôt.
  const history = rows.map((row, i) => {
    const previous = rows[i - 1]?.depotId === row.depotId ? rows[i - 1] : null;
    return {
      ...row,
      changePct: previous ? priceChangePct(previous.price, row.price) : null,
    };
  });
  const today = todayParis();
  const current = new Map<string, (typeof history)[number]>();
  for (const row of history) {
    if (row.effectiveDate <= today) current.set(row.depotId, row);
  }
  return {
    article,
    history: [...history].sort(
      (a, b) =>
        b.effectiveDate.localeCompare(a.effectiveDate) ||
        a.depot.localeCompare(b.depot, "fr")
    ),
    current: [...current.values()],
    usedIn: [
      ...recipes.map((r) => ({ kind: "Recette", name: r.recipe.product.name })),
      ...menus.map((m) => ({ kind: "Menu", name: m.menu.name })),
    ],
  };
}
