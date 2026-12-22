"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { safeFormAction } from "@/lib/actions/safe-action";
import {
  formValues,
  optionalDate,
  optionalFile,
  optionalText,
  requiredDate,
} from "@/lib/actions/fields";
import {
  createDelisting,
  createIncident,
  decideDelisting,
  updateIncident,
} from "@/services/suppliers.service";

const supplierName = z
  .string({ message: "Fournisseur requis" })
  .min(1, "Fournisseur requis");

export const createIncidentAction = safeFormAction(
  {
    permission: "supplier:write",
    schema: z.object({
      supplierName,
      storeId: z.string().uuid().nullable(),
      category: z.enum(["QUALITE", "LIVRAISON", "RUPTURE", "PRIX", "AUTRE"]),
      severity: z.enum(["MINEURE", "MAJEURE", "CRITIQUE"]),
      occurredOn: requiredDate,
      description: z
        .string({ message: "Description requise" })
        .min(1, "Description requise"),
      file: optionalFile,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await createIncident(actor, input);
    revalidatePath("/fournisseurs/incidents");
    return "Incident déclaré.";
  }
);

export const updateIncidentAction = safeFormAction(
  {
    permission: "supplier:write",
    schema: z.object({
      incidentId: z.string().uuid(),
      status: z.enum(["OUVERT", "EN_COURS", "RESOLU"]),
      resolution: optionalText,
    }),
    prepare: formValues,
  },
  async ({ incidentId, ...input }, actor) => {
    await updateIncident(actor, incidentId, input);
    revalidatePath("/fournisseurs/incidents");
    return "Incident mis à jour.";
  }
);

export const createDelistingAction = safeFormAction(
  {
    permission: "supplier:write",
    schema: z.object({
      supplierName,
      productName: optionalText,
      reason: z.string({ message: "Motif requis" }).min(1, "Motif requis"),
      replacement: optionalText,
      effectiveOn: optionalDate,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await createDelisting(actor, input);
    revalidatePath("/fournisseurs/dereferencements");
    return "Demande de déréférencement transmise à la direction.";
  }
);

export const decideDelistingAction = safeFormAction(
  {
    permission: "direction:cockpit",
    schema: z.object({
      id: z.string().uuid(),
      decision: z.enum(["VALIDER", "REFUSER"]),
    }),
    prepare: formValues,
  },
  async ({ id, decision }, actor) => {
    await decideDelisting(actor, id, decision === "VALIDER");
    revalidatePath("/fournisseurs/dereferencements");
    revalidatePath("/dg/a-valider");
    return "Décision enregistrée.";
  }
);
