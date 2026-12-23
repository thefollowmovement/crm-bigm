"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { decimalString, formValues, requiredDate } from "@/lib/actions/fields";
import { safeFormAction } from "@/lib/actions/safe-action";
import { saveDailyStat } from "@/services/branch-stats.service";

export const saveDailyStatAction = safeFormAction(
  {
    permission: "branch:operate",
    schema: z.object({
      storeId: z.string().uuid("Succursale requise"),
      date: requiredDate,
      revenue: decimalString,
      tickets: z.coerce.number().int().min(0, "Nombre de tickets invalide"),
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await saveDailyStat(actor, input);
    revalidatePath("/succursales/performances");
    return "Journée enregistrée.";
  }
);
