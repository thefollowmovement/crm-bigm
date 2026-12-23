// Instruction d'un site (étape 60) : score, prévisionnel et point mort.
// Fichier pur — montants en centimes entiers (règle n°6).
import { fromCents, toCents } from "@/lib/money";

export const APPLICATION_DOCS: Record<string, string> = {
  IDENTITE: "Pièce d'identité du dirigeant",
  KBIS: "Extrait Kbis et statuts",
  PRESENTATION: "Présentation de l'enseigne et du concept",
  PREVISIONNEL: "Prévisionnel d'exploitation",
  FINANCEMENT: "Attestation bancaire ou de financement",
  BILANS: "Bilans ou références",
};

export const SITE_CRITERIA = [
  { key: "footfallScore", label: "Flux" },
  { key: "competitionScore", label: "Concurrence" },
  { key: "catchmentScore", label: "Zone de chalandise" },
  { key: "accessibilityScore", label: "Accessibilité" },
] as const;

type Scores = Record<(typeof SITE_CRITERIA)[number]["key"], number | null>;

// Score sur 100, seulement quand les quatre critères sont notés (de 1 à 5) :
// un score partiel serait trompeur pour comparer deux sites.
export function siteScore(site: Scores): { score: number | null; filled: number } {
  const values = SITE_CRITERIA.map((c) => site[c.key]).filter(
    (v): v is number => v !== null
  );
  const filled = values.length;
  if (filled < SITE_CRITERIA.length) return { score: null, filled };
  const sum = values.reduce((a, b) => a + b, 0);
  return { score: Math.round((sum * 100) / (5 * filled)), filled };
}

export type ForecastInput = {
  forecastRevenue: string | null;
  forecastFoodCostPct: string | null;
  forecastPayroll: string | null;
  forecastOtherFixed: string | null;
  forecastVariablePct: string | null;
  monthlyRent: string | null;
};

export type Forecast = {
  foodCost: string;
  otherVariable: string;
  fixedCosts: string; // loyer + masse salariale + autres charges fixes
  result: string | null; // null sans CA prévisionnel
  breakEven: string | null; // null si les charges variables atteignent 100 %
};

// Sans aucune hypothèse, un « point mort » réduit au loyer serait trompeur.
export function hasForecast(input: ForecastInput): boolean {
  return [
    input.forecastRevenue,
    input.forecastFoodCostPct,
    input.forecastPayroll,
    input.forecastOtherFixed,
    input.forecastVariablePct,
  ].some((value) => value !== null);
}

// Point mort = charges fixes / (1 − part des charges variables), arrondi au
// centime supérieur.
export function computeForecast(input: ForecastInput): Forecast {
  const cents = (value: string | null) => (value ? toCents(value) : 0);
  const revenue = cents(input.forecastRevenue);
  const foodPct = cents(input.forecastFoodCostPct); // centièmes de %
  const variablePct = cents(input.forecastVariablePct);
  const share = (pct: number) => Math.round((revenue * pct) / 10_000);
  const foodCost = share(foodPct);
  const otherVariable = share(variablePct);
  const fixed =
    cents(input.monthlyRent) +
    cents(input.forecastPayroll) +
    cents(input.forecastOtherFixed);
  const margin = 10_000 - foodPct - variablePct;
  return {
    foodCost: fromCents(foodCost),
    otherVariable: fromCents(otherVariable),
    fixedCosts: fromCents(fixed),
    result:
      input.forecastRevenue === null
        ? null
        : fromCents(revenue - foodCost - otherVariable - fixed),
    breakEven:
      margin <= 0 ? null : fromCents(Math.ceil((fixed * 10_000) / margin)),
  };
}
