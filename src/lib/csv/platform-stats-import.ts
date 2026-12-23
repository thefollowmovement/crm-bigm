// Import CSV des performances hebdomadaires des plateformes (étape 62) :
// boutique ; plateforme ; semaine ; ca ; commandes ; note ; annulations.
// Fichier pur, tolérant aux exports Excel (BOM, « 1 234,56 », JJ/MM/AAAA).

import {
  parseFrenchAmount,
  parseFrenchDate,
  parseFrenchInteger,
  type ParseError,
} from "@/lib/csv/revenue-import";
import type { DeliveryChannel } from "@/lib/delivery";
import { csvToMatrix } from "@/lib/import/tabular";

export type ParsedStatRow = {
  line: number;
  storeCode: string;
  platform: DeliveryChannel;
  weekStart: string;
  revenue: string;
  orders: number;
  rating: string | null;
  cancellations: number;
};

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

const PLATFORMS: Record<string, DeliveryChannel> = {
  ubereats: "UBER_EATS",
  uber: "UBER_EATS",
  deliveroo: "DELIVEROO",
  applibigm: "APPLI_BIG_M",
  appli: "APPLI_BIG_M",
};

export function parsePlatformStatsCsv(text: string): {
  rows: ParsedStatRow[];
  errors: ParseError[];
} {
  const [header = [], ...lines] = csvToMatrix(text);
  const columns = header.map(normalize);
  const index = (name: string) => columns.indexOf(name);
  const required = ["boutique", "plateforme", "semaine", "ca", "commandes"];
  const missing = required.filter((name) => index(name) < 0);
  if (missing.length > 0) {
    return {
      rows: [],
      errors: [{ line: 1, message: `Colonnes manquantes : ${missing.join(", ")}.` }],
    };
  }
  const rows: ParsedStatRow[] = [];
  const errors: ParseError[] = [];
  lines.forEach((cells, i) => {
    const line = i + 2;
    if (cells.every((c) => !c.trim())) return;
    const cell = (name: string) => (cells[index(name)] ?? "").trim();
    const platform = PLATFORMS[normalize(cell("plateforme"))];
    const weekStart = parseFrenchDate(cell("semaine"));
    const revenue = parseFrenchAmount(cell("ca"));
    const orders = parseFrenchInteger(cell("commandes"));
    const rating = cell("note") ? parseFrenchAmount(cell("note")) : null;
    const cancellations = cell("annulations")
      ? parseFrenchInteger(cell("annulations"))
      : 0;
    const problem = !cell("boutique")
      ? "boutique vide"
      : !platform
        ? "plateforme inconnue"
        : !weekStart
          ? "semaine illisible"
          : revenue === null
            ? "CA illisible"
            : orders === null
              ? "nombre de commandes illisible"
              : cell("note") && (rating === null || Number(rating) > 5)
                ? "note invalide (sur 5)"
                : cancellations === null
                  ? "annulations illisibles"
                  : null;
    if (problem) {
      errors.push({ line, message: `Ligne ${line} : ${problem}.` });
      return;
    }
    rows.push({
      line,
      storeCode: cell("boutique"),
      platform,
      weekStart: weekStart!,
      revenue: revenue!,
      orders: orders!,
      rating,
      cancellations: cancellations!,
    });
  });
  return { rows, errors };
}
