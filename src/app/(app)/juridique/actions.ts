"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { safeFormAction } from "@/lib/actions/safe-action";
import {
  decimalString,
  formValues,
  optionalDate,
  optionalText,
  requiredDate,
  requiredFile,
} from "@/lib/actions/fields";
import {
  addLegalEvent,
  attachLegalFile,
  createLegalCase,
  decideAgreement,
  updateLegalCase,
} from "@/services/legal.service";

const caseType = z.enum([
  "MISE_EN_DEMEURE",
  "PROCEDURE_COLLECTIVE",
  "ACCORD_TRANSACTIONNEL",
  "CONTENTIEUX",
  "AUTRE",
]);

const commonFields = {
  title: z.string({ message: "Objet requis" }).min(1, "Objet requis"),
  storeId: z.string().uuid().nullable(),
  counterparty: optionalText,
  amount: decimalString.nullable(),
  dueDate: optionalDate,
  description: optionalText,
};

const createSchema = z.object({
  ...commonFields,
  type: caseType,
  openedOn: requiredDate,
});

const updateSchema = z.object({
  ...commonFields,
  caseId: z.string().uuid(),
  status: z.enum(["OUVERT", "EN_COURS", "CLOS"]),
});

function refresh(id?: string) {
  revalidatePath("/juridique");
  if (id) revalidatePath(`/juridique/${id}`);
}

export const createLegalCaseAction = safeFormAction(
  { permission: "legal:write", schema: createSchema, prepare: formValues },
  async (input, actor) => {
    await createLegalCase(actor, input);
    refresh();
    return "Dossier créé.";
  }
);

export const updateLegalCaseAction = safeFormAction(
  { permission: "legal:write", schema: updateSchema, prepare: formValues },
  async ({ caseId, ...input }, actor) => {
    await updateLegalCase(actor, caseId, input);
    refresh(caseId);
    return "Dossier mis à jour.";
  }
);

export const decideAgreementAction = safeFormAction(
  {
    permission: "legal:write",
    schema: z.object({
      caseId: z.string().uuid(),
      decision: z.enum(["VALIDER", "REFUSER"]),
    }),
    prepare: formValues,
  },
  async ({ caseId, decision }, actor) => {
    await decideAgreement(actor, caseId, decision === "VALIDER");
    refresh(caseId);
    revalidatePath("/dg/a-valider");
    return decision === "VALIDER" ? "Accord validé." : "Accord refusé.";
  }
);

export const addLegalEventAction = safeFormAction(
  {
    permission: "legal:write",
    schema: z.object({
      caseId: z.string().uuid(),
      eventDate: requiredDate,
      note: z.string({ message: "Note requise" }).min(1, "Note requise"),
    }),
    prepare: formValues,
  },
  async ({ caseId, ...input }, actor) => {
    await addLegalEvent(actor, caseId, input);
    refresh(caseId);
    return "Événement ajouté.";
  }
);

export const attachLegalFileAction = safeFormAction(
  {
    permission: "legal:write",
    schema: z.object({
      caseId: z.string().uuid(),
      title: optionalText,
      file: requiredFile,
    }),
    prepare: formValues,
  },
  async ({ caseId, file, title }, actor) => {
    await attachLegalFile(actor, caseId, file, title);
    refresh(caseId);
    return "Pièce ajoutée au dossier.";
  }
);
