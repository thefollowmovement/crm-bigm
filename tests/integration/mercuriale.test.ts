// Import de la mercuriale DPS (étape 63).
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db, pool } from "@/lib/db/client";
import { depots, ingredients } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/session";
import { ForbiddenError } from "@/lib/authz/guards";
import { parseMercuriale } from "@/lib/import/mercuriale";
import {
  createMenu,
  getApplicablePrices,
  setMenuItem,
  setPackaging,
} from "@/services/foodcost.service";
import { buildMercurialeWorkbook } from "@/lib/export/mercuriale";
import { readTabularFile } from "@/lib/import/tabular";
import { importMercuriale } from "@/services/mercuriale-import.service";
import {
  createVersion,
  getProductSheet,
  getVersion,
  listVersions,
  restoreVersionPrices,
  snapshotMercuriale,
} from "@/services/mercuriale.service";
import { updateArticleSheet } from "@/services/supply.service";
import { resetDb } from "./setup/reset-db";
import { createTestUser } from "../helpers/factories";

let appro: SessionUser;

async function session(role: "APPRO" | "FRANCHISE"): Promise<SessionUser> {
  const u = await createTestUser({ role });
  return {
    id: u.id,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    role: u.role,
    pole: u.pole,
    franchiseeId: u.franchiseeId,
  };
}

const file = (rows: string[][]) =>
  parseMercuriale([["Gamme", "Code", "Produit", "Prix HT"], ...rows]).articles;

beforeEach(async () => {
  await resetDb();
  appro = await session("APPRO");
});

afterAll(async () => {
  await pool.end();
});

describe("import de la mercuriale", () => {
  const rows = [
    ["Sauces", "ART1", "Sauce burger", "3.99"],
    ["Pains", "ART2", "Buns", "6.69"],
    ["Pains", "ART3", "Sans prix", ""],
  ];
  const run = (input: string[][], effectiveDate: string, depotId: string | null = null) =>
    importMercuriale(appro, { articles: file(input), depotId, effectiveDate });

  it("crée le dépôt DPS Market, puis ne duplique rien au réimport", async () => {
    const first = await run(rows, "2026-01-01");
    expect(first).toMatchObject({ created: 3, prices: 2, withoutPrice: 1, depots: 1 });
    expect(await db.query.depots.findMany()).toMatchObject([{ code: "DPS-MARKET" }]);

    const again = await run(rows, "2026-02-01");
    expect(again).toMatchObject({ created: 0, updated: 0, prices: 0 });

    // Article renommé (même code) et nouveau tarif : historique conservé.
    const changed = await run([["Pains", "ART2", "Buns brioche", "7.00"]], "2026-03-01");
    expect(changed).toMatchObject({ created: 0, prices: 1 });
    expect(await db.query.ingredients.findMany()).toHaveLength(3);
    expect(await db.query.ingredientPrices.findMany()).toHaveLength(3);
  });

  it("met le prix sur chaque dépôt et ne touche pas un article au kilo", async () => {
    await db.insert(depots).values([
      { code: "D1", name: "D1" },
      { code: "D2", name: "D2" },
    ]);
    await db.insert(ingredients).values({ name: "Buns", unit: "KG" });
    const report = await run(rows, "2026-01-01");
    expect(report).toMatchObject({ created: 2, prices: 2, depots: 2 });
    expect(report.warnings[0]).toContain("autre unité");
  });

  it("calcule le prix à la pièce et convertit les quantités en colis", async () => {
    await run([["Pains", "ART2", "Buns", "6.69"]], "2026-01-01");
    const [buns] = await db.query.ingredients.findMany();
    const menu = await createMenu(appro, { name: "Menu", salePriceHT: null });
    await setMenuItem(appro, menu.id, { ingredientId: buns.id, rawQuantity: "0.025" });

    await setPackaging(appro, buns.id, { quantity: "40", unit: "PIECE" });
    const [item] = await db.query.menuItems.findMany();
    expect(item.quantity).toBe("1.0000");
    const [depot] = await db.query.depots.findMany();
    const prices = await getApplicablePrices(appro, "2026-01-02");
    expect(prices.get(depot.id)?.get(buns.id)).toBe("0.1673");

    await expect(setPackaging(appro, buns.id, null)).rejects.toThrow("recettes");

    // Un réimport ne remplace pas la saisie par ce qu'il lit dans le nom.
    await run([["Pains", "ART2", "Buns PAR 30 PCS", "6.69"]], "2026-02-01");
    expect((await db.query.ingredients.findMany())[0].packQuantity).toBe("40.0000");
  });

  it("modifie la fiche complète et protège les recettes", async () => {
    await run(rows, "2026-01-01");
    const buns = (await db.query.ingredients.findMany()).find((a) => a.name === "Buns")!;
    const sheet = {
      name: "Buns brioche",
      reference: "ART2",
      range: "Pains",
      supplierLabel: "BUNS DPS",
      category: "ALIMENTAIRE" as const,
      unit: "COLIS" as const,
      pack: { quantity: "40", unit: "PIECE" as const },
      price: { amount: "7.20", depotId: null, effectiveDate: "2026-02-01" },
    };
    await updateArticleSheet(appro, buns.id, sheet);
    const [depot] = await db.query.depots.findMany();
    expect((await getApplicablePrices(appro, "2026-02-02")).get(depot.id)?.get(buns.id)).toBe(
      "0.1800"
    );

    await expect(
      updateArticleSheet(appro, buns.id, { ...sheet, name: "SAUCE BURGER" })
    ).rejects.toThrow("existe déjà");
    // Changer l'unité d'achat sans nouveau prix fausserait les coûts.
    await expect(
      updateArticleSheet(appro, buns.id, { ...sheet, unit: "KG", price: null })
    ).rejects.toThrow("nouveau prix");

    const menu = await createMenu(appro, { name: "Menu", salePriceHT: null });
    await setMenuItem(appro, menu.id, { ingredientId: buns.id, rawQuantity: "1" });
    await expect(
      updateArticleSheet(appro, buns.id, { ...sheet, pack: null })
    ).rejects.toThrow("recettes");
    expect(
      (await db.query.ingredients.findMany()).find((a) => a.id === buns.id)
    ).toMatchObject({ name: "Buns brioche", packUnit: "PIECE" });
  });

  it("versionne chaque import, exporte et rétablit les prix", async () => {
    const row = (price: string) => file([["Pains", "ART2", "Buns 40 pièces", price]]);
    const load = (price: string, date: string) =>
      importMercuriale(appro, {
        articles: row(price),
        depotId: null,
        effectiveDate: date,
        fileName: "m.xlsx",
      });
    await load("10", "2026-01-01");
    await load("12", "2026-02-01");
    // Réimport identique : aucune version de plus.
    await load("12", "2026-02-01");
    const versions = await listVersions(appro);
    expect(versions.map((v) => v.label)).toEqual(["Import de m.xlsx", "Import de m.xlsx"]);
    expect(await createVersion(appro, "Rien de neuf")).toBeNull();

    const first = versions[1];
    expect(await restoreVersionPrices(appro, first.id)).toEqual({
      restored: 1,
      skipped: 0,
    });
    const [buns] = await db.query.ingredients.findMany();
    const sheet = await getProductSheet(appro, buns.id);
    expect(sheet?.current.map((c) => c.price)).toEqual(["10.0000"]);
    expect(sheet?.history).toHaveLength(3);
    expect(sheet?.history[0].changePct).toBe(-16.7);

    // Le classeur exporté se relit avec l'import.
    const version = await getVersion(appro, first.id);
    const [depot] = await db.query.depots.findMany();
    const read = readTabularFile(
      buildMercurialeWorkbook(version!.snapshot, depot.id),
      "export.xlsx",
      4
    );
    if ("error" in read) throw new Error(read.error);
    expect(parseMercuriale(read.rows).articles).toEqual([
      expect.objectContaining({
        name: "Buns 40 pièces",
        reference: "ART2",
        price: "10",
        pack: { quantity: "40", unit: "PIECE" },
        packFromFile: true,
      }),
    ]);
    expect(await snapshotMercuriale(appro)).toHaveLength(1);
  });

  it("est refusé sans les droits", async () => {
    await expect(
      importMercuriale(await session("FRANCHISE"), {
        articles: file(rows),
        depotId: null,
        effectiveDate: "2026-01-01",
      })
    ).rejects.toThrow(ForbiddenError);
  });
});
