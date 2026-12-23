// Règles PURES du pôle Fournisseurs (étape 62) : retards, inventaires,
// trimestres, liens WhatsApp. Les quantités sont des strings numeric(12,3) :
// l'arithmétique se fait en millièmes entiers.

import { addDaysIso, daysBetweenIso, startOfWeekIso } from "@/lib/dates";

const QTY_RE = /^-?\d+(?:\.\d{1,3})?$/;

export function toMilli(quantity: string): number {
  if (!QTY_RE.test(quantity)) throw new Error(`Quantité invalide : « ${quantity} ».`);
  const negative = quantity.startsWith("-");
  const [int, dec = ""] = quantity.replace("-", "").split(".");
  const value = Number(int) * 1000 + Number(dec.padEnd(3, "0"));
  return negative ? -value : value;
}

// 12500 → "12,5" (affichage français, sans zéros inutiles).
export function formatMilli(milli: number): string {
  const sign = milli < 0 ? "-" : "";
  const abs = Math.abs(milli);
  const dec = String(abs % 1000).padStart(3, "0").replace(/0+$/, "");
  return `${sign}${Math.floor(abs / 1000)}${dec ? `,${dec}` : ""}`;
}

export const formatQuantity = (quantity: string) => formatMilli(toMilli(quantity));

export function isOrderLate(
  order: { status: string; expectedDate: string | null },
  today: string
): boolean {
  if (order.status === "LIVREE" || order.status === "ANNULEE") return false;
  return order.expectedDate !== null && order.expectedDate < today;
}

export type StockAnalysis = {
  current: number; // millièmes
  previous: number | null;
  received: number;
  sent: number;
  // previous + reçu − sorti − compté ; null sans inventaire précédent.
  consumption: number | null;
  // Consommation négative : on a compté plus que possible → écart à vérifier.
  anomaly: boolean;
  // Jours de stock restants au rythme constaté (null si rien consommé).
  daysLeft: number | null;
};

export function analyseStock(input: {
  current: string;
  countedOn: string;
  previous: { quantity: string; countedOn: string } | null;
  received: number;
  sent: number;
}): StockAnalysis {
  const current = toMilli(input.current);
  const base = {
    current,
    received: input.received,
    sent: input.sent,
  };
  if (!input.previous) {
    return { ...base, previous: null, consumption: null, anomaly: false, daysLeft: null };
  }
  const previous = toMilli(input.previous.quantity);
  const consumption = previous + input.received - input.sent - current;
  const days = daysBetweenIso(input.previous.countedOn, input.countedOn);
  return {
    ...base,
    previous,
    consumption,
    anomaly: consumption < 0,
    daysLeft:
      consumption > 0 && days > 0 ? Math.floor((current * days) / consumption) : null,
  };
}

// « 2026-T4 » ↔ bornes du trimestre civil.
export function quarterOf(date: string): string {
  return `${date.slice(0, 4)}-T${Math.ceil(Number(date.slice(5, 7)) / 3)}`;
}

export function quarterRange(quarter: string): { from: string; to: string } {
  const match = quarter.match(/^(\d{4})-T([1-4])$/);
  if (!match) throw new Error("Trimestre invalide.");
  const [year, q] = [match[1], Number(match[2])];
  const first = String(q * 3 - 2).padStart(2, "0");
  const last = q * 3;
  const lastDay = new Date(Date.UTC(Number(year), last, 0)).getUTCDate();
  return {
    from: `${year}-${first}-01`,
    to: `${year}-${String(last).padStart(2, "0")}-${lastDay}`,
  };
}

export function previousQuarter(quarter: string): string {
  return quarterOf(addDaysIso(quarterRange(quarter).from, -1));
}

export const mondayOf = startOfWeekIso;

// Numéro français « 06 12 34 56 78 » → lien wa.me avec message pré-rempli.
export function whatsappLink(phone: string | null, text: string): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 9) return null;
  const international = digits.startsWith("00")
    ? digits.slice(2)
    : digits.startsWith("0")
      ? `33${digits.slice(1)}`
      : digits;
  return `https://wa.me/${international}?text=${encodeURIComponent(text)}`;
}
