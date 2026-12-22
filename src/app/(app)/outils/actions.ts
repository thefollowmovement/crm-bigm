"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { safeFormAction } from "@/lib/actions/safe-action";
import { formValues, optionalDate, optionalText } from "@/lib/actions/fields";
import { setStoreTool } from "@/services/digital-tools.service";

export const setStoreToolAction = safeFormAction(
  {
    permission: "software:write",
    schema: z.object({
      storeId: z.string().uuid(),
      tool: z.enum([
        "POS_KDS",
        "CHECKLIST_OUVERTURE",
        "FIDELITE",
        "MENU_BOARDS",
      ]),
      status: z.enum(["NON_EQUIPE", "PLANIFIE", "EQUIPE"]),
      provider: optionalText,
      installedOn: optionalDate,
      notes: optionalText,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await setStoreTool(actor, input);
    revalidatePath("/outils", "layout");
    return "Déploiement mis à jour.";
  }
);
