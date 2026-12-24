import { describe, expect, it } from "vitest";

import {
  diffMercuriale,
  fingerprint,
  type MercurialeSnapshotLine,
} from "@/lib/mercuriale-versions";

const line = (
  ingredientId: string,
  price: string | null,
  extra: Partial<MercurialeSnapshotLine> = {}
): MercurialeSnapshotLine => ({
  ingredientId,
  name: ingredientId,
  reference: null,
  range: null,
  supplierLabel: null,
  unit: "COLIS",
  packQuantity: null,
  packUnit: null,
  depotId: "d1",
  depot: "DPS",
  price,
  ...extra,
});

describe("versions de la mercuriale", () => {
  it("liste les ajouts, retraits et changements de prix", () => {
    const diff = diffMercuriale(
      [line("Buns", "10.0000"), line("Sauce", "4.0000"), line("Ancien", "1.0000")],
      [line("Buns", "11.0000"), line("Sauce", "4.00"), line("Neuf", "2.0000")]
    );
    expect(diff.added).toEqual(["Neuf"]);
    expect(diff.removed).toEqual(["Ancien"]);
    expect(diff.prices).toEqual([
      expect.objectContaining({ name: "Buns", changePct: 10 }),
    ]);
  });

  it("reconnaît deux états identiques quel que soit l'ordre", () => {
    const a = [line("Buns", "10.0000"), line("Sauce", "4.0000")];
    expect(fingerprint(a)).toBe(fingerprint([...a].reverse()));
    expect(fingerprint(a)).not.toBe(fingerprint([a[0], line("Sauce", "5.0000")]));
  });
});
