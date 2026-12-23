import { describe, expect, it } from "vitest";

import { costUnit, toContentQuantity, unitPrice } from "@/lib/foodcost";
import { detectPack } from "@/lib/import/pack";
import { parseMercuriale } from "@/lib/import/mercuriale";

const read = (name: string, label: string | null = null) => {
  const pack = detectPack(name, label);
  return pack && `${pack.quantity} ${pack.unit}${pack.doubt ? " ?" : ""}`;
};

describe("contenance d'un colis", () => {
  it.each([
    ["ALGERIENNE STICK NAWHAL'S PAR 200 PCS", "200 PIECE"],
    ["KETCHUP STICK 10G COLONA COLIS 500 PCS", "500 PIECE"],
    ["STEAK 100% BOEUF 45 G X 110 PCS (4,95 KG)", "110 PIECE"],
    ["COCA COLA 33 CL PAR 24", "24 PIECE"],
    ["BRICK TROPICO TROPICAL 20CL*6", "6 PIECE"],
    ["SAUCE BURGER BIG M BIBERON 900ML", "0.9 L"],
    ["CHICKEN TANDOORI BARQUETTE 2,5 KG", "2.5 KG"],
    ["TOMATE CERISE PAR 250G", "0.25 KG"],
    ["HUILE DE TOURNESOL BIDON 10 LITRES", "10 L"],
    ["SEL FIN COLIS DE 10 X 1 KG", "10 KG"],
    ["SAC KRAFT MARRON 26*17*29 PAR 250 PCS", "250 PIECE"],
    ["BARQ CTN KRAFT A/C PET 750ML /300P", "300 PIECE"],
    ["RIZ JASMIN CAMBODGE 20KG /1P", "20 KG"],
    ["SRIRACHA FORTE 'COCK' 4.5L /4P", "18 L ?"],
    ["EMMENTAL FONDU PLAQUETTE 88 TR SOIT 1.25 KG", "88 PIECE"],
    ["BOISSON CHAUDE", null],
  ])("%s", (name, expected) => {
    expect(read(name)).toBe(expected);
  });

  it("complète avec la désignation DPS et signale les contradictions", () => {
    expect(read("GANTS NITRILE TAILLE M", "GANT NITRILE PAR 100 PCS")).toBe("100 PIECE");
    expect(read("STEAK FARMER 45G", "STEAK 45 G X 108 PCS 4.86KG")).toBe("108 PIECE");
    expect(read("PAIN NAAN 50G * 75 PCS", "PAIN NAAN 50G X 72 PCS")).toBe("75 PIECE ?");
    expect(read("DONUTS SACHET 1 KG", "SAUCE CHEEZY BIBERON 840 G")).toBe("1 KG ?");
  });

  it("calcule le prix à l'unité et convertit les fractions de colis", () => {
    const buns = { unit: "COLIS", packQuantity: "40.0000", packUnit: "PIECE" } as const;
    expect(costUnit(buns)).toBe("PIECE");
    expect(unitPrice("6.6900", buns)).toBe("0.1673");
    expect(unitPrice("6.69", { unit: "KG", packQuantity: null, packUnit: null })).toBe(
      "6.69"
    );
    expect(toContentQuantity("0.0250", "40.0000")).toBe("1.0000");
  });

  it("préfère les colonnes du fichier à la lecture du nom", () => {
    const { articles } = parseMercuriale([
      ["Produit", "Prix HT", "Quantité par colis", "Unité (pièce, kg, L)"],
      ["SAUCE 900ML", "3", "750", "ml"],
      ["BOISSON", "16", "24", "pièce"],
      ["SEL 1KG", "1", "", ""],
    ]);
    expect(articles.map((a) => [a.pack?.quantity, a.pack?.unit, a.packFromFile])).toEqual([
      ["0.75", "L", true],
      ["24", "PIECE", true],
      ["1", "KG", false],
    ]);
  });
});
