// Créneaux des équipes de succursale (étape 61). Une fin avant le début
// désigne le lendemain (fermeture après minuit). Fichier pur.

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function toMinutes(time: string): number {
  if (!TIME_RE.test(time)) throw new Error(`Heure invalide : « ${time} ».`);
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function interval(start: string, end: string): [number, number] {
  const from = toMinutes(start);
  const to = toMinutes(end);
  if (from === to) throw new Error("La fin doit différer du début.");
  return [from, to > from ? to : to + 24 * 60];
}

export function shiftMinutes(start: string, end: string): number {
  const [from, to] = interval(start, end);
  return to - from;
}

export function shiftsOverlap(
  a: { startTime: string; endTime: string },
  b: { startTime: string; endTime: string }
): boolean {
  const [aFrom, aTo] = interval(a.startTime, a.endTime);
  const [bFrom, bTo] = interval(b.startTime, b.endTime);
  return aFrom < bTo && bFrom < aTo;
}

export function formatHours(minutes: number): string {
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${String(rest).padStart(2, "0")}` : ""}`;
}
