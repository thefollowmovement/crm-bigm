// Contenance d'un colis lue dans la désignation (« PAR 200 PCS », « 1KG »,
// « BIBERON 900ML ») — fichier PUR. Une proposition, à contrôler si `doubt`.

export type Pack = { quantity: string; unit: "PIECE" | "KG" | "L" };
export type DetectedPack = Pack & { doubt: string | null };

type Found = Pack & { doubt?: string };

// Grandeurs en dix-millièmes de l'unité de base, en entiers.
const FACTORS: Record<string, [Pack["unit"], number]> = {
  KG: ["KG", 10_000],
  GR: ["KG", 10],
  G: ["KG", 10],
  L: ["L", 10_000],
  LITRE: ["L", 10_000],
  LITRES: ["L", 10_000],
  CL: ["L", 100],
  ML: ["L", 10],
};

const MEASURE = "(\\d+(?:\\.\\d+)?)\\s*(KG|GR|G|LITRES?|L|CL|ML)\\b";
const NOT_A_MEASURE = "(?!\\s*(?:KG|GR|G|LITRES?|L|CL|ML|CM|MM)\\b)(?![.\\d])";

function format(tenThousandths: number): string {
  const text = (tenThousandths / 10_000).toFixed(4);
  return text.replace(/\.?0+$/, "");
}

const measure = (value: string, unit: string, times = 1): Found => {
  const [base, factor] = FACTORS[unit];
  return { unit: base, quantity: format(Math.round(Number(value) * factor) * times) };
};
const pieces = (count: string): Found => ({
  unit: "PIECE",
  quantity: String(Number(count)),
});

function normalize(text: string): string {
  return (
    text
      .toUpperCase()
      .replace(/Œ/g, "OE")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/(\d),(\d)/g, "$1.$2")
      // Dimensions (26*17*29, 21*21*6CM) : ce ne sont pas des quantités.
      .replace(/\b\d+(?:\.\d+)?(?:\s*\*\s*\d+(?:\.\d+)?)+\s*(?:CM|MM)?\b/g, " ")
  );
}

function scan(text: string): { count: Found | null; weight: Found | null } {
  const value = normalize(text);
  const weights = value.match(new RegExp(MEASURE));
  const weight = weights ? measure(weights[1], weights[2]) : null;

  // « 4.5L /4P » : 4 contenants ; « 750ML /300P » : 300 barquettes.
  const slash = value.match(/\/\s*(\d+)\s*P\b/);
  if (slash) {
    const n = Number(slash[1]);
    if (!weights || n >= 50) return { count: pieces(slash[1]), weight };
    if (n === 1) return { count: null, weight };
    return {
      count: null,
      weight: {
        ...measure(weights[1], weights[2], n),
        doubt: `Compris comme ${n} × ${weights[1]} ${weights[2]}.`,
      },
    };
  }

  // « 10 X 1 KG »
  const multiple = value.match(new RegExp(`\\b(\\d+)\\s*X\\s*${MEASURE}`));
  if (multiple && !/\b(?:PCS|PAR)\b/.test(value)) {
    return {
      count: null,
      weight: measure(multiple[2], multiple[3], Number(multiple[1])),
    };
  }

  const count =
    value.match(/(\d+)\s*(?:PCS|PIECES|DOSETTES|FEUILLES|ROULEAUX|PARTS|TR)\b/) ??
    value.match(
      new RegExp(`\\b(?:PAR|X|COLIS DE|SACHET DE|CARTON DE)\\s*(\\d+)\\b${NOT_A_MEASURE}`)
    ) ??
    value.match(/(?:CL|ML|L)\s*\*\s*(\d+)/);
  return { count: count ? pieces(count[1]) : null, weight };
}

export function detectPack(
  name: string,
  designation: string | null = null
): DetectedPack | null {
  const own = scan(name);
  const other = scan(designation ?? "");
  // Un nombre de pièces prime sur un poids (« 45 G X 110 PCS »).
  const chosen = own.count ?? other.count ?? own.weight ?? other.weight;
  if (!chosen || chosen.quantity === "0") return null;

  const best = (s: typeof own) => s.count ?? s.weight;
  const a = best(own);
  const b = best(other);
  const measured = (u: Pack["unit"]) => u !== "PIECE";
  const conflict =
    a &&
    b &&
    ((a.unit === b.unit && a.quantity !== b.quantity) ||
      (a.unit !== b.unit && measured(a.unit) && measured(b.unit)));

  return {
    quantity: chosen.quantity,
    unit: chosen.unit,
    doubt: conflict
      ? `Le nom indique ${a.quantity} ${a.unit}, la désignation DPS ${b.quantity} ${b.unit}.`
      : (chosen.doubt ?? null),
  };
}
