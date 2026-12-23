// Promotions et lancements de produits (étape 61) : état et avancement
// DÉRIVÉS, jamais stockés (règle n°8). Fichier pur.

export type OperationStatus = "A_VENIR" | "EN_COURS" | "TERMINEE" | "ANNULEE";

export const OPERATION_STATUS_LABELS: Record<OperationStatus, string> = {
  A_VENIR: "À venir",
  EN_COURS: "En cours",
  TERMINEE: "Terminée",
  ANNULEE: "Annulée",
};

export function operationStatus(
  operation: { startDate: string; endDate: string | null; isCancelled: boolean },
  today: string
): OperationStatus {
  if (operation.isCancelled) return "ANNULEE";
  if (today < operation.startDate) return "A_VENIR";
  if (operation.endDate !== null && today > operation.endDate) return "TERMINEE";
  return "EN_COURS";
}
