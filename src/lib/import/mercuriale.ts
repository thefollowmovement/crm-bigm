// Lecture de la mercuriale DPS (Excel ou CSV) — fichier PUR.
// Colonnes : Gamme, Code, Produit, Désignation DPS, Prix d'achat HT retenu (€).

export type MercurialeArticle = {
  line: number;
  name: string;
  reference: string | null;
  range: string | null;
  supplierLabel: string | null;
  price: string | null;
  unit: "PIECE" | "COLIS";
  category: "ALIMENTAIRE" | "SAUCE" | "EMBALLAGE" | "AUTRE";
};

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
    articles.push({
      line,
      name,
      reference: cell(at.reference) || null,
      range,
      supplierLabel: cell(at.label) || null,
      price,
      unit: /\bla pi[eè]ce\b/i.test(name) ? "PIECE" : "COLIS",
      category: categoryOf(range ?? ""),
    });
  });

  return { articles, errors };
}
