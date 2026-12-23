// Loi Doubin (art. L330-3 et R330-2 du Code de commerce) : le DIP se remet au
// moins 20 jours avant la signature du contrat ou tout versement.
import { addDaysIso } from "@/lib/dates";

export const DIP_DELAY_DAYS = 20;

export function dipWarning(input: {
  dipDate: string | null;
  entryFeePaidDate: string | null;
  franchiseSignedDate: string | null;
}): string | null {
  const dates = [input.entryFeePaidDate, input.franchiseSignedDate].filter(
    (d): d is string => d !== null
  );
  if (dates.length === 0) return null;
  if (input.dipDate === null) {
    return "Paiement ou signature sans date de remise du DIP.";
  }
  const earliest = addDaysIso(input.dipDate, DIP_DELAY_DAYS);
  return dates.some((d) => d < earliest)
    ? `Moins de ${DIP_DELAY_DAYS} jours entre la remise du DIP et le paiement ou la signature (loi Doubin).`
    : null;
}
