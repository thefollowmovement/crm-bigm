"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  decimalString,
  formValues,
  optionalDate,
  optionalText,
  requiredDate,
} from "@/lib/actions/fields";
import { nullable, safeFormAction } from "@/lib/actions/safe-action";
import {
  addLeaseEvent,
  attachPremisesFiles,
  createPremises,
  updatePremises,
  updatePremisesStudy,
} from "@/services/premises.service";

const amountString = z
  .string()
  .trim()
  .regex(/^\d+(?:[.,]\d{1,2})?$/, "Montant invalide (ex. 1234,56)")
  .transform((v) => v.replace(",", "."))
  .nullable();
const surfaceString = z
  .string()
  .trim()
  .regex(/^\d+(?:[.,]\d)?$/, "Surface invalide (ex. 85,5)")
  .transform((v) => v.replace(",", "."))
  .nullable();
const isFile = (v: unknown) => v instanceof File;
const filesField = z.array(z.custom<File>(isFile)).min(1, "Fichier requis");

const premisesFields = z.object({
  address: z.string().trim().min(1, "Adresse requise"),
  city: z.string().trim().min(1, "Ville requise"),
  postalCode: z.string().trim().nullable(),
  surfaceM2: surfaceString,
  monthlyRent: amountString,
  leaseRights: amountString,
  status: z.enum(["DISPONIBLE", "EN_NEGOCIATION", "RETENU", "ECARTE"]),
  agentId: z.string().uuid().nullable(),
  source: z.enum(["AGENT", "FONCIERE", "ANNONCE", "RESEAU", "AUTRE"]).nullable(),
  notes: z.string().trim().nullable(),
});

function preparePremises(formData: FormData) {
  return {
    address: formData.get("address"),
    city: formData.get("city"),
    postalCode: nullable(formData.get("postalCode")),
    surfaceM2: nullable(formData.get("surfaceM2")),
    monthlyRent: nullable(formData.get("monthlyRent")),
    leaseRights: nullable(formData.get("leaseRights")),
    status: formData.get("status") ?? "DISPONIBLE",
    agentId: nullable(formData.get("agentId")),
    source: nullable(formData.get("source")),
    notes: nullable(formData.get("notes")),
  };
}

export const createPremisesAction = safeFormAction(
  {
    permission: "development:write",
    schema: premisesFields,
    prepare: preparePremises,
  },
  async (input, actor) => {
    await createPremises(actor, input);
    revalidatePath("/developpement/locaux");
    return "Local ajouté à la base.";
  }
);

export const updatePremisesAction = safeFormAction(
  {
    permission: "development:write",
    schema: premisesFields.extend({ premisesId: z.string().uuid() }),
    prepare: (formData) => ({
      ...preparePremises(formData),
      premisesId: formData.get("premisesId"),
    }),
  },
  async (input, actor) => {
    const { premisesId, ...fields } = input;
    await updatePremises(actor, premisesId, fields);
    revalidatePath(`/developpement/locaux/${premisesId}`);
    revalidatePath("/developpement/locaux");
    return "Local mis à jour.";
  }
);

export const uploadPremisesFilesAction = safeFormAction(
  {
    permission: "development:write",
    schema: z.object({
      premisesId: z.string().uuid(),
      files: filesField,
    }),
    prepare: (formData) => ({
      premisesId: formData.get("premisesId"),
      files: formData
        .getAll("files")
        .filter((f): f is File => f instanceof File && f.size > 0),
    }),
  },
  async (input, actor) => {
    await attachPremisesFiles(actor, input.premisesId, input.files);
    revalidatePath(`/developpement/locaux/${input.premisesId}`);
    return "Photo / document ajouté.";
  }
);

// ── Instruction du site (étape 60) ───────────────────────────────

const score = z.coerce.number().int().min(1).max(5).nullable();
const percent = decimalString.refine(
  (v) => Number(v) <= 100,
  "Un pourcentage va de 0 à 100."
);
const premisesId = z.string().uuid();

function refreshSite(id: string) {
  revalidatePath(`/developpement/locaux/${id}`);
  revalidatePath("/developpement/locaux");
}

export const saveQualificationAction = safeFormAction(
  {
    permission: "development:write",
    schema: z.object({
      premisesId,
      footfallScore: score,
      competitionScore: score,
      catchmentScore: score,
      accessibilityScore: score,
      fieldNotes: optionalText,
    }),
    prepare: formValues,
  },
  async ({ premisesId: id, ...patch }, actor) => {
    await updatePremisesStudy(actor, id, patch);
    refreshSite(id);
    return "Qualification enregistrée.";
  }
);

export const saveMarketStudyAction = safeFormAction(
  {
    permission: "development:write",
    schema: z.object({ premisesId, marketStudy: optionalText }),
    prepare: formValues,
  },
  async ({ premisesId: id, ...patch }, actor) => {
    await updatePremisesStudy(actor, id, patch);
    refreshSite(id);
    return "Note d'opportunité enregistrée.";
  }
);

export const saveForecastAction = safeFormAction(
  {
    permission: "development:write",
    schema: z.object({
      premisesId,
      forecastRevenue: decimalString.nullable(),
      forecastFoodCostPct: percent.nullable(),
      forecastPayroll: decimalString.nullable(),
      forecastOtherFixed: decimalString.nullable(),
      forecastVariablePct: percent.nullable(),
    }),
    prepare: formValues,
  },
  async ({ premisesId: id, ...patch }, actor) => {
    await updatePremisesStudy(actor, id, patch);
    refreshSite(id);
    return "Prévisionnel enregistré.";
  }
);

export const saveApplicationDocsAction = safeFormAction(
  {
    permission: "development:write",
    schema: z.object({ premisesId, docs: z.array(z.string()) }),
    prepare: (formData) => ({
      premisesId: formData.get("premisesId"),
      docs: formData.getAll("docs"),
    }),
  },
  async ({ premisesId: id, docs }, actor) => {
    await updatePremisesStudy(actor, id, { applicationDocs: docs });
    refreshSite(id);
    return "Dossier preneur mis à jour.";
  }
);

export const saveLeaseOfferAction = safeFormAction(
  {
    permission: "development:write",
    schema: z.object({
      premisesId,
      offerDate: optionalDate,
      offerRent: decimalString.nullable(),
      offerFreeMonths: z.coerce.number().int().min(0).max(36).nullable(),
      offerSteps: optionalText,
      offerWorks: optionalText,
      offerWorksAmount: decimalString.nullable(),
    }),
    prepare: formValues,
  },
  async ({ premisesId: id, ...patch }, actor) => {
    await updatePremisesStudy(actor, id, patch);
    refreshSite(id);
    return "Offre de prise à bail enregistrée.";
  }
);

export const addLeaseEventAction = safeFormAction(
  {
    permission: "development:write",
    schema: z.object({
      premisesId,
      stage: z.enum(["LOI", "NEGOCIATION", "SIGNE", "ABANDONNE"]),
      eventDate: requiredDate,
      notes: optionalText,
    }),
    prepare: formValues,
  },
  async ({ premisesId: id, ...input }, actor) => {
    await addLeaseEvent(actor, id, input);
    refreshSite(id);
    return "Étape du bail enregistrée.";
  }
);
