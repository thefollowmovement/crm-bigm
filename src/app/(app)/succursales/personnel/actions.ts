"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  decimalString,
  formValues,
  optionalDate,
  optionalFile,
  optionalText,
  requiredDate,
} from "@/lib/actions/fields";
import { safeFormAction } from "@/lib/actions/safe-action";
import {
  addDisciplinaryRecord,
  createTeamMember,
  updateTeamMember,
} from "@/services/branch-team.service";

const requiredText = (message: string) =>
  z.string({ message }).trim().min(1, message);

const member = {
  storeId: z.string().uuid("Succursale requise"),
  firstName: requiredText("Prénom requis"),
  lastName: requiredText("Nom requis"),
  position: requiredText("Poste requis"),
  email: optionalText,
  phone: optionalText,
  contractType: z.enum(["CDI", "CDD", "APPRENTISSAGE", "STAGE", "EXTRA"]),
  hireDate: requiredDate,
  endDate: optionalDate,
  salaryMonthly: decimalString.nullable(),
};

function refresh(id?: string) {
  revalidatePath("/succursales/personnel");
  if (id) revalidatePath(`/succursales/personnel/${id}`);
}

export const createTeamMemberAction = safeFormAction(
  { permission: "branch:team", schema: z.object(member), prepare: formValues },
  async (input, actor) => {
    await createTeamMember(actor, input);
    refresh();
    return "Salarié ajouté.";
  }
);

export const updateTeamMemberAction = safeFormAction(
  {
    permission: "branch:team",
    schema: z.object({
      ...member,
      employeeId: z.string().uuid(),
      isActive: z.enum(["oui", "non"]),
    }),
    prepare: formValues,
  },
  async ({ employeeId, isActive, ...input }, actor) => {
    await updateTeamMember(actor, employeeId, {
      ...input,
      isActive: isActive === "oui",
    });
    refresh(employeeId);
    return "Fiche enregistrée.";
  }
);

export const addDisciplinaryAction = safeFormAction(
  {
    permission: "branch:team",
    schema: z.object({
      employeeId: z.string().uuid(),
      type: z.enum([
        "ENTRETIEN",
        "AVERTISSEMENT",
        "BLAME",
        "MISE_A_PIED",
        "LICENCIEMENT",
        "AUTRE",
      ]),
      date: requiredDate,
      reason: requiredText("Motif requis"),
      decision: optionalText,
      file: optionalFile,
    }),
    prepare: (formData) => ({ file: null, ...formValues(formData) }),
  },
  async ({ employeeId, file, ...input }, actor) => {
    await addDisciplinaryRecord(actor, employeeId, input, file);
    refresh(employeeId);
    return "Élément enregistré au dossier.";
  }
);
