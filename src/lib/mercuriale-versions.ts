// Versions de la mercuriale (étape 66) — fichier PUR.

import { toTenThousandths } from "./foodcost";

// Une ligne par article et par dépôt ; un article sans tarif a une ligne seule
// sans dépôt ni prix.
export type MercurialeSnapshotLine = {
  ingredientId: string;
  name: string;
  reference: string | null;
  range: string | null;
  supplierLabel: string | null;
  unit: "KG" | "L" | "PIECE" | "COLIS";
  packQuantity: string | null;
  packUnit: "KG" | "L" | "PIECE" | "COLIS" | null;
  depotId: string | null;
  depot: string | null;
  price: string | null;
};

const lineKey = (l: MercurialeSnapshotLine) => `${l.ingredientId}:${l.depotId ?? ""}`;

// Empreinte stable (indépendante de l'ordre des lignes et des clés JSON).
export function fingerprint(lines: MercurialeSnapshotLine[]): string {
  return lines
    .map((l) =>
      JSON.stringify([
        lineKey(l),
        l.name,
        l.reference,
        l.range,
        l.supplierLabel,
        l.unit,
        l.packQuantity,
        l.packUnit,
        l.price,
      ])
    )
    .sort()
    .join("\n");
}

// Variation en % (affichage seulement), null si non calculable.
export function priceChangePct(before: string, after: string): number | null {
  const old = Number(toTenThousandths(before));
  if (old === 0) return null;
  return Math.round(((Number(toTenThousandths(after)) - old) / old) * 1000) / 10;
}

export type MercurialeDiff = {
  added: string[];
  removed: string[];
  prices: {
    ingredientId: string;
    name: string;
    depot: string;
    before: string | null;
    after: string | null;
    changePct: number | null;
  }[];
};

// Ce qui a changé entre une version et un état plus récent.
export function diffMercuriale(
  before: MercurialeSnapshotLine[],
  after: MercurialeSnapshotLine[]
): MercurialeDiff {
  const names = (lines: MercurialeSnapshotLine[]) =>
    new Map(lines.map((l) => [l.ingredientId, l.name]));
  const oldNames = names(before);
  const newNames = names(after);
  const only = (a: Map<string, string>, b: Map<string, string>) =>
    [...a]
      .filter(([id]) => !b.has(id))
      .map(([, name]) => name)
      .sort((x, y) => x.localeCompare(y, "fr"));

  const oldPrices = new Map(before.map((l) => [lineKey(l), l]));
  const newPrices = new Map(after.map((l) => [lineKey(l), l]));
  const prices: MercurialeDiff["prices"] = [];
  for (const key of new Set([...oldPrices.keys(), ...newPrices.keys()])) {
    const a = oldPrices.get(key);
    const b = newPrices.get(key);
    const line = b ?? a!;
    // Les articles ajoutés ou retirés figurent déjà dans leur propre liste.
    if (!oldNames.has(line.ingredientId) || !newNames.has(line.ingredientId)) continue;
    const from = a?.price ?? null;
    const to = b?.price ?? null;
    if (from === to) continue;
    if (from && to && toTenThousandths(from) === toTenThousandths(to)) continue;
    prices.push({
      ingredientId: line.ingredientId,
      name: newNames.get(line.ingredientId)!,
      depot: line.depot ?? "",
      before: from,
      after: to,
      changePct: from && to ? priceChangePct(from, to) : null,
    });
  }
  prices.sort(
    (a, b) => a.name.localeCompare(b.name, "fr") || a.depot.localeCompare(b.depot, "fr")
  );
  return { added: only(newNames, oldNames), removed: only(oldNames, newNames), prices };
}
