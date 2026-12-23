import { describe, expect, it } from "vitest";

import { parseMercuriale } from "@/lib/import/mercuriale";

const HEADER = ["Gamme", "Code", "Produit", "Désignation DPS", "Prix d'achat HT retenu (€)"];

describe("lecture de la mercuriale DPS", () => {
  it("reprend code, gamme, désignation, prix et unité", () => {
    const { articles, errors } = parseMercuriale([
      HEADER,
      ["Sauces en stick", "ART0400", "ALGERIENNE  STICK", "ALGERIENNE STICK", "12.89"],
      ["Fruits & légumes", "ART0358", "ICEBERG LA PIECE", "", "1,29"],
      ["Emballages & papier", "", "BOITE", "", ""],
    ]);
    expect(errors).toEqual([]);
    expect(articles).toMatchObject([
      {
        name: "ALGERIENNE STICK",
        reference: "ART0400",
        price: "12.89",
        unit: "COLIS",
        category: "SAUCE",
      },
      { unit: "PIECE", price: "1.29", supplierLabel: null, category: "ALIMENTAIRE" },
      { reference: null, price: null, category: "EMBALLAGE" },
    ]);
  });

  it("signale les doublons, les prix illisibles et un fichier sans colonnes", () => {
    const { articles, errors } = parseMercuriale([
      HEADER,
      ["", "A", "Sel", "", "abc"],
      ["", "B", "SEL", "", "1"],
    ]);
    expect(articles).toHaveLength(1);
    expect(articles[0].price).toBeNull();
    expect(errors).toHaveLength(2);
    expect(parseMercuriale([["Nom", "Tarif"]]).errors[0]).toContain("introuvables");
  });
});
