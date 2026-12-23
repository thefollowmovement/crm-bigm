"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  formValues,
  optionalDate,
  optionalFile,
  optionalText,
} from "@/lib/actions/fields";
import { safeFormAction } from "@/lib/actions/safe-action";
import {
  addCandidate,
  createJobOpening,
  setCandidateStatus,
  setJobOpeningStatus,
} from "@/services/branch-team.service";

const requiredText = (message: string) =>
  z.string({ message }).trim().min(1, message);

function refresh() {
  revalidatePath("/succursales/recrutement");
}

export const createOpeningAction = safeFormAction(
  {
    permission: "branch:team",
    schema: z.object({
      storeId: z.string().uuid("Succursale requise"),
      title: requiredText("Intitulé du poste requis"),
      contractType: z.enum(["CDI", "CDD", "APPRENTISSAGE", "STAGE", "EXTRA"]),
      neededDate: optionalDate,
      notes: optionalText,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await createJobOpening(actor, input);
    refresh();
    return "Poste ouvert.";
  }
);

export const openingStatusAction = safeFormAction(
  {
    permission: "branch:team",
    schema: z.object({
      openingId: z.string().uuid(),
      status: z.enum(["OUVERT", "POURVU", "ANNULE"]),
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await setJobOpeningStatus(actor, input.openingId, input.status);
    refresh();
    return "Poste mis à jour.";
  }
);

export const addCandidateAction = safeFormAction(
  {
    permission: "branch:team",
    schema: z.object({
      openingId: z.string().uuid(),
      name: requiredText("Nom requis"),
      phone: optionalText,
      email: optionalText,
      notes: optionalText,
      cv: optionalFile,
    }),
    prepare: (formData) => ({ cv: null, ...formValues(formData) }),
  },
  async ({ openingId, cv, ...input }, actor) => {
    await addCandidate(actor, openingId, input, cv);
    refresh();
    return "Candidature ajoutée.";
  }
);

export const candidateStatusAction = safeFormAction(
  {
    permission: "branch:team",
    schema: z.object({
      candidateId: z.string().uuid(),
      status: z.enum(["RECU", "ENTRETIEN", "RETENU", "REFUSE"]),
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await setCandidateStatus(actor, input.candidateId, input.status);
    refresh();
    return "Candidature mise à jour.";
  }
);
