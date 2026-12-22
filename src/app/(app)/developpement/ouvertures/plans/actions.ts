"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { safeFormAction } from "@/lib/actions/safe-action";
import { formValues, optionalText, requiredFile } from "@/lib/actions/fields";
import {
  addOpeningPlan,
  decideOpeningPlan,
} from "@/services/opening-plans.service";

export const addOpeningPlanAction = safeFormAction(
  {
    permission: "opening:write",
    schema: z.object({
      projectId: z.string({ message: "Projet requis" }).uuid("Projet requis"),
      kind: z.enum(["ARCHITECTE", "CUISINE"]),
      title: z.string({ message: "Titre requis" }).min(1, "Titre requis"),
      file: requiredFile,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await addOpeningPlan(actor, input);
    revalidatePath("/developpement/ouvertures/plans");
    return "Plan déposé, en attente de validation.";
  }
);

export const decideOpeningPlanAction = safeFormAction(
  {
    permission: "direction:cockpit",
    schema: z.object({
      id: z.string().uuid(),
      decision: z.enum(["VALIDER", "REFUSER"]),
      comment: optionalText.optional(),
    }),
    prepare: formValues,
  },
  async ({ id, decision, comment }, actor) => {
    await decideOpeningPlan(actor, id, decision === "VALIDER", comment ?? null);
    revalidatePath("/developpement/ouvertures/plans");
    revalidatePath("/dg/a-valider");
    return "Décision enregistrée.";
  }
);
