"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { formValues, requiredDate } from "@/lib/actions/fields";
import { safeFormAction } from "@/lib/actions/safe-action";
import { addShift, removeShift } from "@/services/branch-team.service";

const time = z.string({ message: "Heure requise" }).regex(/^\d{2}:\d{2}$/, "Heure requise");

export const addShiftAction = safeFormAction(
  {
    permission: "branch:team",
    schema: z.object({
      employeeId: z.string().uuid("Salarié requis"),
      date: requiredDate,
      startTime: time,
      endTime: time,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await addShift(actor, input);
    revalidatePath("/succursales/planning");
    return "Créneau ajouté.";
  }
);

export const removeShiftAction = safeFormAction(
  {
    permission: "branch:team",
    schema: z.object({ shiftId: z.string().uuid() }),
    prepare: formValues,
  },
  async (input, actor) => {
    await removeShift(actor, input.shiftId);
    revalidatePath("/succursales/planning");
    return "Créneau retiré.";
  }
);
