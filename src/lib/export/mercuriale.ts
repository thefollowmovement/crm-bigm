// Classeur Excel de la mercuriale (étape 66) : la 1re feuille reprend les
// colonnes de l'import, pour corriger puis réimporter.

import * as XLSX from "xlsx";

import type { MercurialeSnapshotLine } from "@/lib/mercuriale-versions";

const PACK_UNITS = { PIECE: "pièce", KG: "kg", L: "L", COLIS: "" } as const;

const amount = (value: string | null) => (value === null ? "" : Number(value));

export function buildMercurialeWorkbook(
  lines: MercurialeSnapshotLine[],
  // Dépôt dont le prix figure sur la 1re feuille (à défaut, un autre dépôt).
  depotId: string | null
): Buffer {
  const articles = new Map<string, MercurialeSnapshotLine>();
  for (const line of lines) {
    if (!articles.has(line.ingredientId) || line.depotId === depotId) {
      articles.set(line.ingredientId, line);
    }
  }
  const main = [
    [
      "Gamme",
      "Code",
      "Produit",
      "Désignation DPS",
      "Prix d'achat HT (€)",
      "Quantité par colis",
      "Unité",
    ],
    ...[...articles.values()]
      .sort(
        (a, b) =>
          (a.range ?? "").localeCompare(b.range ?? "", "fr") ||
          a.name.localeCompare(b.name, "fr")
      )
      .map((l) => [
        l.range ?? "",
        l.reference ?? "",
        l.name,
        l.supplierLabel ?? "",
        amount(l.price),
        amount(l.packQuantity),
        l.packQuantity && l.packUnit ? PACK_UNITS[l.packUnit] : "",
      ]),
  ];
  const byDepot = [
    ["Produit", "Code", "Dépôt", "Prix HT (€)"],
    ...lines
      .filter((l) => l.price !== null)
      .map((l) => [l.name, l.reference ?? "", l.depot ?? "", amount(l.price)]),
  ];

  const book = XLSX.utils.book_new();
  const sheet = (rows: (string | number)[][], widths: number[]) => {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = widths.map((wch) => ({ wch }));
    return ws;
  };
  XLSX.utils.book_append_sheet(
    book,
    sheet(main, [22, 12, 48, 40, 18, 18, 8]),
    "Mercuriale"
  );
  XLSX.utils.book_append_sheet(book, sheet(byDepot, [48, 12, 24, 14]), "Prix par dépôt");
  return XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
