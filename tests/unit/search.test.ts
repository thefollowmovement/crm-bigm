import { describe, expect, it } from "vitest";

import { filterRows, matchesSearch, searchEntries } from "@/lib/search";

describe("recherche", () => {
  it("ignore la casse, les accents et l'ordre des mots", () => {
    expect(matchesSearch("Évolution du packaging", "packaging evol")).toBe(true);
    expect(matchesSearch("Œufs", "oeuf")).toBe(true);
    expect(matchesSearch("Sauces", "frites")).toBe(false);
  });

  it("préfère l'expression exacte dans une liste", () => {
    const rows = ["Sauce demo 1 3,79 €", "Sauce demo 3 3,79 €"];
    expect(filterRows(rows, "demo 3")).toEqual([false, true]);
    expect(filterRows(rows, "3,79 sauce")).toEqual([true, true]);
  });

  it("classe les titres avant les descriptions, une entrée par page", () => {
    const entry = (href: string, label: string, keywords = "") => ({
      href,
      label,
      hint: null,
      keywords,
    });
    const entries = [
      entry("/a", "Contrats", "plateformes restaurants"),
      entry("/b", "Restaurants"),
      entry("/b", "LIV-02 · Restaurants"),
    ];
    expect(searchEntries(entries, "restaurants").map((e) => e.label)).toEqual([
      "Restaurants",
      "Contrats",
    ]);
    expect(searchEntries(entries, "  ")).toEqual([]);
  });
});
