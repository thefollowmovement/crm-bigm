import { z } from "zod";

// Champs Zod partagés par les formulaires de l'arborescence DG (étape 55).
// Les valeurs vides sont converties en null par `formValues`.

export const requiredDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date requise");
export const optionalDate = requiredDate.nullable();
export const optionalText = z.string().trim().nullable();
export const decimalString = z
  .string()
  .trim()
  .regex(/^\d+(?:[.,]\d{1,2})?$/, "Nombre invalide (ex. 1234,56)")
  .transform((v) => v.replace(",", "."));

const isUsableFile = (v: unknown) => v instanceof File && v.size > 0;
export const requiredFile = z.custom<File>(isUsableFile, "Fichier requis");
export const optionalFile = requiredFile.nullable();

// FormData → objet : chaînes rognées ("" → null), fichiers vides → null.
export function formValues(formData: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") {
      const trimmed = value.trim();
      out[key] = trimmed === "" ? null : trimmed;
    } else {
      out[key] = value.size > 0 ? value : null;
    }
  }
  return out;
}
