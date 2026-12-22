"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { safeFormAction } from "@/lib/actions/safe-action";
import {
  decimalString,
  formValues,
  optionalFile,
  optionalText,
  requiredDate,
} from "@/lib/actions/fields";
import {
  createCustomerRating,
  createMysteryVisit,
  deleteCustomerRating,
  deleteMysteryVisit,
} from "@/services/network-quality.service";

const storeId = z.string({ message: "Boutique requise" }).uuid("Boutique requise");
const reviewCount = z
  .string()
  .regex(/^\d{1,7}$/, "Nombre d'avis invalide")
  .transform(Number)
  .nullable();

function refresh(path: string) {
  revalidatePath(path);
  revalidatePath("/reseau/alertes-franchises");
}

export const createMysteryVisitAction = safeFormAction(
  {
    permission: "network:write",
    schema: z.object({
      storeId,
      visitDate: requiredDate,
      score: decimalString,
      comment: optionalText,
      file: optionalFile,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await createMysteryVisit(actor, input);
    refresh("/reseau/visites-mystere");
    return "Visite mystère enregistrée.";
  }
);

export const deleteMysteryVisitAction = safeFormAction(
  {
    permission: "network:write",
    schema: z.object({ id: z.string().uuid() }),
    prepare: formValues,
  },
  async ({ id }, actor) => {
    await deleteMysteryVisit(actor, id);
    refresh("/reseau/visites-mystere");
    return "Visite mystère supprimée.";
  }
);

export const createCustomerRatingAction = safeFormAction(
  {
    permission: "network:write",
    schema: z.object({
      storeId,
      source: z.enum([
        "GOOGLE",
        "UBER_EATS",
        "DELIVEROO",
        "JUST_EAT",
        "TRIPADVISOR",
        "AUTRE",
      ]),
      rating: decimalString,
      reviewCount,
      recordedOn: requiredDate,
      comment: optionalText,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await createCustomerRating(actor, input);
    refresh("/reseau/notes-clients");
    return "Note enregistrée.";
  }
);

export const deleteCustomerRatingAction = safeFormAction(
  {
    permission: "network:write",
    schema: z.object({ id: z.string().uuid() }),
    prepare: formValues,
  },
  async ({ id }, actor) => {
    await deleteCustomerRating(actor, id);
    refresh("/reseau/notes-clients");
    return "Relevé supprimé.";
  }
);
