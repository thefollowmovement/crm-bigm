// Lecture de la mercuriale DPS (Excel ou CSV) — fichier PUR.
// Colonnes : Gamme, Code, Produit, Désignation DPS, Prix d'achat HT retenu (€),
// et en option « Quantité par colis » et « Unité ».

import { detectPack, type Pack } from "@/lib/import/pack";

export type MercurialeArticle = {
  line: number;
  name: string;
  reference: string | null;
  range: string | null;
  supplierLabel: string | null;
  price: string | null;
  unit: "PIECE" | "COLIS";
  category: "ALIMENTAIRE" | "SAUCE" | "EMBALLAGE" | "AUTRE";
  pack: Pack | null;
  // Écrite dans les colonnes du fichier : elle remplace celle du CRM.
  packFromFile: boolean;
};

const PACK_UNITS: Record<string, [Pack["unit"], number]> = {
  piece: ["PIECE", 1],
  pieces: ["PIECE", 1],
  pcs: ["PIECE", 1],
  kg: ["KG", 1],
  g: ["KG", 1000],
  l: ["L", 1],
  litre: ["L", 1],
  litres: ["L", 1],
  cl: ["L", 100],
  ml: ["L", 1000],
};

function filePack(quantity: string, unit: string): Pack | null {
  const value = Number(quantity.replace(/\s/g, "").replace(",", "."));
  const known = PACK_UNITS[plain(unit)];
  if (!known || !(value > 0)) return null;
  const text = (value / known[1]).toFixed(4).replace(/\.?0+$/, "");
  return { quantity: text, unit: known[0] };
}

const plain = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const clean = (value: string | undefined) => (value ?? "").replace(/\s+/g, " ").trim();

function categoryOf(range: string): MercurialeArticle["category"] {
  const key = plain(range);
  if (key.startsWith("emballage")) return "EMBALLAGE";
  if (key.startsWith("sauce")) return "SAUCE";
  if (key.startsWith("hygiene")) return "AUTRE";
  return "ALIMENTAIRE";
}

export function parseMercuriale(rows: string[][]): {
  articles: MercurialeArticle[];
  errors: string[];
} {
  const headerIndex = rows.findIndex((row) => {
    const cells = row.map(plain);
    return cells.includes("produit") && cells.some((c) => c.startsWith("prix"));
  });
  if (headerIndex < 0) {
    return {
      articles: [],
      errors: ["Colonnes « Produit » et « Prix d'achat HT » introuvables."],
    };
  }
  const header = rows[headerIndex].map(plain);
  const column = (test: (cell: string) => boolean) => header.findIndex(test);
  const at = {
    range: column((c) => c === "gamme"),
    reference: column((c) => c === "code"),
    name: column((c) => c === "produit"),
    label: column((c) => c.startsWith("designation")),
    price: column((c) => c.startsWith("prix")),
    packQuantity: column((c) => c.startsWith("quantite")),
    packUnit: column((c) => c.startsWith("unite")),
  };

  const articles: MercurialeArticle[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();

  rows.slice(headerIndex + 1).forEach((row, i) => {
    const line = headerIndex + i + 2;
    const cell = (index: number) => (index < 0 ? "" : clean(row[index]));
    const name = cell(at.name);
    if (!name) return;
    if (seen.has(name.toLowerCase())) {
      errors.push(`Ligne ${line} : « ${name} » figure deux fois.`);
      return;
    }
    seen.add(name.toLowerCase());

    const rawPrice = cell(at.price).replace(/€|EUR|\s/g, "").replace(",", ".");
    const price = /^\d{1,8}(\.\d{1,4})?$/.test(rawPrice) ? rawPrice : null;
    if (rawPrice && !price) {
      errors.push(`Ligne ${line} : prix illisible pour « ${name} ».`);
    }
    const range = cell(at.range) || null;
    const supplierLabel = cell(at.label) || null;
    const unit = /\bla pi[eè]ce\b/i.test(name) ? "PIECE" : "COLIS";

    const written = filePack(cell(at.packQuantity), cell(at.packUnit));
    if (!written && cell(at.packQuantity)) {
      errors.push(
        `Ligne ${line} : quantité ou unité du colis illisible pour « ${name} ».`
      );
    }
    const detected = written ? null : detectPack(name, supplierLabel);
    const pack =
      unit !== "COLIS"
        ? null
        : (written ??
          (detected ? { quantity: detected.quantity, unit: detected.unit } : null));

    articles.push({
      line,
      name,
      reference: cell(at.reference) || null,
      range,
      supplierLabel,
      price,
      unit,
      pack,
      packFromFile: Boolean(written),
      category: categoryOf(range ?? ""),
    });
  });

  return { articles, errors };
}
