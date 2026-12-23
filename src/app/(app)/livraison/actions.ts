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
  requiredFile,
} from "@/lib/actions/fields";
import { safeFormAction } from "@/lib/actions/safe-action";
import { parsePlatformStatsCsv } from "@/lib/csv/platform-stats-import";
import { DELIVERY_CHANNELS } from "@/lib/delivery";
import * as delivery from "@/services/delivery.service";

const id = z.string().uuid();
const required = (message: string) =>
  z.string({ message }).trim().min(1, message);
const channel = z.enum(DELIVERY_CHANNELS);
const count = z.coerce.number().int().min(0, "Nombre invalide");

function done(message: string) {
  revalidatePath("/livraison", "layout");
  return message;
}

export const saveAgreementAction = safeFormAction(
  {
    permission: "delivery:write",
    schema: z.object({
      agreementId: id.nullable(),
      platform: z.enum(["UBER_EATS", "DELIVEROO", "APPLI_BIG_M"]),
      status: z.enum(["NEGOCIATION", "ACTIF", "TERMINE"]),
      commissionPct: decimalString.nullable(),
      bonus: optionalText,
      conditions: optionalText,
      startDate: optionalDate,
      endDate: optionalDate,
      file: optionalFile,
    }),
    prepare: (formData) => ({
      agreementId: null,
      file: null,
      ...formValues(formData),
    }),
  },
  async ({ agreementId, file, ...input }, actor) => {
    await delivery.saveAgreement(actor, agreementId, input, file);
    return done("Contrat enregistré.");
  }
);

export const setRestaurantStatusAction = safeFormAction(
  {
    permission: "delivery:write",
    schema: z.object({
      storeId: id,
      platform: channel,
      status: z.enum(["EN_ATTENTE", "ACTIF", "SUSPENDU"]),
      accountRef: optionalText,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await delivery.setRestaurantStatus(actor, input);
    return done("Statut du restaurant mis à jour.");
  }
);

export const saveListingsAction = safeFormAction(
  {
    permission: "delivery:write",
    schema: z.object({
      productId: id,
      entries: z.array(
        z.object({
          platform: channel,
          price: decimalString.nullable(),
          isListed: z.boolean(),
          photoOk: z.boolean(),
        })
      ),
    }),
    prepare: (formData) => ({
      productId: formData.get("productId"),
      entries: DELIVERY_CHANNELS.map((platform) => ({
        platform,
        price: String(formData.get(`price:${platform}`) ?? "").trim() || null,
        isListed: formData.has(`listed:${platform}`),
        photoOk: formData.has(`photo:${platform}`),
      })),
    }),
  },
  async (input, actor) => {
    await delivery.saveListings(actor, input.productId, input.entries);
    return done("Menu mis à jour.");
  }
);

export const createPlatformIncidentAction = safeFormAction(
  {
    permission: "delivery:write",
    schema: z.object({
      storeId: required("Restaurant requis").pipe(id),
      platform: channel,
      type: z.enum([
        "STORE_FERME",
        "MAUVAISE_NOTE",
        "RECLAMATION",
        "REMBOURSEMENT",
        "AUTRE",
      ]),
      date: requiredDate,
      refundAmount: decimalString.nullable(),
      description: required("Description requise"),
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await delivery.createPlatformIncident(actor, input);
    return done("Incident enregistré.");
  }
);

export const resolvePlatformIncidentAction = safeFormAction(
  {
    permission: "delivery:write",
    schema: z.object({ incidentId: id, comment: optionalText }),
    prepare: formValues,
  },
  async (input, actor) => {
    await delivery.resolvePlatformIncident(actor, input.incidentId, input.comment);
    return done("Incident résolu.");
  }
);

export const saveStatAction = safeFormAction(
  {
    permission: "delivery:write",
    schema: z.object({
      storeId: required("Restaurant requis").pipe(id),
      platform: channel,
      weekStart: requiredDate,
      revenue: decimalString,
      orders: count,
      rating: decimalString.nullable(),
      cancellations: count,
    }),
    prepare: (formData) => ({ cancellations: 0, ...formValues(formData) }),
  },
  async (input, actor) => {
    await delivery.savePlatformStat(actor, {
      ...input,
      cancellations: input.cancellations,
    });
    return done("Semaine enregistrée.");
  }
);

export const importStatsAction = safeFormAction(
  {
    permission: "delivery:write",
    schema: z.object({ file: requiredFile }),
    prepare: formValues,
  },
  async ({ file }, actor) => {
    const parsed = parsePlatformStatsCsv(await file.text());
    const report = await delivery.importPlatformStats(actor, parsed.rows);
    const errors = [...parsed.errors.map((e) => e.message), ...report.errors];
    revalidatePath("/livraison", "layout");
    if (errors.length > 0) {
      throw new Error(
        `${report.created} créée(s), ${report.updated} mise(s) à jour. ${errors.slice(0, 5).join(" ")}`
      );
    }
    return `Import terminé : ${report.created} créée(s), ${report.updated} mise(s) à jour.`;
  }
);

export const createAppRequestAction = safeFormAction(
  {
    permission: "delivery:write",
    schema: z.object({
      type: z.enum(["BUG", "EVOLUTION"]),
      title: required("Titre requis"),
      description: optionalText,
      priority: z.enum(["BASSE", "NORMALE", "HAUTE"]),
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await delivery.createAppRequest(actor, input);
    return done("Demande enregistrée.");
  }
);

export const setAppRequestStatusAction = safeFormAction(
  {
    permission: "delivery:write",
    schema: z.object({
      requestId: id,
      status: z.enum(["A_TRANSMETTRE", "TRANSMIS", "EN_COURS", "LIVRE"]),
    }),
  },
  async (input, actor) => {
    await delivery.setAppRequestStatus(actor, input.requestId, input.status);
    return done("Statut mis à jour.");
  }
);
