"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { safeFormAction } from "@/lib/actions/safe-action";
import { formValues, optionalText } from "@/lib/actions/fields";
import { decideSite, reopenSite } from "@/services/premises.service";

function refresh() {
  revalidatePath("/developpement/sites");
  revalidatePath("/developpement/decisions");
  revalidatePath("/developpement/locaux", "layout");
  revalidatePath("/dg/a-valider");
}

export const decideSiteAction = safeFormAction(
  {
    permission: "direction:cockpit",
    schema: z.object({
      id: z.string().uuid(),
      decision: z.enum(["GO", "NO_GO"]),
      comment: optionalText.optional(),
    }),
    prepare: formValues,
  },
  async ({ id, decision, comment }, actor) => {
    await decideSite(actor, id, decision, comment ?? null);
    refresh();
    return decision === "GO" ? "Site retenu (go)." : "Site écarté (no go).";
  }
);

export const reopenSiteAction = safeFormAction(
  {
    permission: "direction:cockpit",
    schema: z.object({ id: z.string().uuid() }),
    prepare: formValues,
  },
  async ({ id }, actor) => {
    await reopenSite(actor, id);
    refresh();
    return "Site remis à l'étude.";
  }
);
