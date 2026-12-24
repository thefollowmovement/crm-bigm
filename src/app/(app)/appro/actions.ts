"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  formValues,
  optionalDate,
  optionalText,
  requiredDate,
  requiredFile,
} from "@/lib/actions/fields";
import { safeFormAction } from "@/lib/actions/safe-action";
import { parseMercuriale } from "@/lib/import/mercuriale";
import { readTabularFile } from "@/lib/import/tabular";
import {
  createVersion,
  restoreVersionPrices,
} from "@/services/mercuriale.service";
import { importMercuriale } from "@/services/mercuriale-import.service";
import { createDepot } from "@/services/purchases.service";
import * as supply from "@/services/supply.service";

const id = z.string().uuid();
const optionalId = id.nullable();
const required = (message: string) =>
  z.string({ message }).trim().min(1, message);
const category = z.enum([
  "ALIMENTAIRE",
  "SAUCE",
  "EMBALLAGE",
  "JOUET",
  "MERCH",
  "AUTRE",
]);
const followUpType = z.enum([
  "VISITE_CENTRALE",
  "REUNION_DPS",
  "ECHANGE_DEPOT",
  "POINT_UBER_EATS",
  "POINT_SAVOUR",
  "AUTRE",
]);

// Schéma hissé en constante : pas de fonction en ligne dans une action exportée.
const unitPrice = z
  .string({ message: "Prix requis" })
  .regex(/^\d+(?:[.,]\d{1,4})?$/, "Prix invalide (ex. 12,50)")
  .transform((v) => v.replace(",", "."));

const packQuantity = z
  .string()
  .regex(/^\d{1,7}(?:[.,]\d{1,4})?$/, "Quantité invalide (ex. 200 ou 1,5)")
  .transform((v) => v.replace(",", "."));

function done(message: string) {
  revalidatePath("/appro", "layout");
  return message;
}

// Champs « qty:<article> » d'un formulaire → lignes renseignées.
function quantityLines(formData: FormData) {
  return [...formData.entries()].flatMap(([key, value]) => {
    const quantity = String(value).trim().replace(",", ".");
    return key.startsWith("qty:") && quantity !== ""
      ? [{ ingredientId: key.slice(4), quantity }]
      : [];
  });
}
const lines = z.array(z.object({ ingredientId: id, quantity: z.string() }));
const withLines = (formData: FormData) => ({
  ...formValues(formData),
  lines: quantityLines(formData),
});

// ── Commandes ────────────────────────────────────────────────────

const orderSchema = z.object({
  kind: z.enum(["COMMANDE", "DISPATCH"]),
  supplier: required("Fournisseur requis"),
  depotId: optionalId,
  campaignId: optionalId,
  orderDate: requiredDate,
  expectedDate: optionalDate,
  notes: optionalText,
  lines,
});

export const createOrderAction = safeFormAction(
  {
    permission: "supply:write",
    schema: orderSchema,
    prepare: (formData) => ({
      depotId: null,
      campaignId: null,
      ...withLines(formData),
    }),
  },
  async (input, actor) => {
    const articles = await supply.listArticles(actor);
    // La famille de la commande est celle de son premier article.
    const first = articles.find((a) => a.id === input.lines[0]?.ingredientId);
    await supply.createOrder(actor, {
      ...input,
      campaignId: input.campaignId ?? null,
      category: first?.category ?? "ALIMENTAIRE",
    });
    return done("Commande enregistrée.");
  }
);

export const setOrderStatusAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      orderId: id,
      status: z.enum(["COMMANDEE", "CONFIRMEE", "EXPEDIEE", "LIVREE", "ANNULEE"]),
    }),
  },
  async (input, actor) => {
    await supply.setOrderStatus(actor, input.orderId, input.status);
    return done("Statut mis à jour.");
  }
);

// ── Articles (mercuriale) et dépôts ──────────────────────────────

export const createArticleAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      name: required("Nom requis"),
      unit: z.enum(["KG", "L", "PIECE", "COLIS"]),
      category,
      reference: optionalText,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await supply.createArticle(actor, input);
    return done("Article ajouté à la mercuriale.");
  }
);

export const saveArticleAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      articleId: id,
      name: required("Nom requis"),
      reference: optionalText,
      range: optionalText,
      supplierLabel: optionalText,
      category,
      unit: z.enum(["KG", "L", "PIECE", "COLIS"]),
      packQuantity: packQuantity.nullable(),
      packUnit: z.enum(["PIECE", "KG", "L"]),
      price: unitPrice.nullable(),
      depotId: z.union([z.literal("TOUS"), id]),
      effectiveDate: requiredDate,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await supply.updateArticleSheet(actor, input.articleId, {
      name: input.name,
      reference: input.reference,
      range: input.range,
      supplierLabel: input.supplierLabel,
      category: input.category,
      unit: input.unit,
      pack: input.packQuantity
        ? { quantity: input.packQuantity, unit: input.packUnit }
        : null,
      price: input.price
        ? {
            amount: input.price,
            depotId: input.depotId === "TOUS" ? null : input.depotId,
            effectiveDate: input.effectiveDate,
          }
        : null,
    });
    revalidatePath("/achats/mercuriale");
    revalidatePath("/foodcost");
    return done("Article enregistré.");
  }
);

export const toggleArticleAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({ articleId: id, active: z.enum(["oui", "non"]) }),
  },
  async (input, actor) => {
    await supply.updateArticle(actor, input.articleId, {
      isActive: input.active === "oui",
    });
    return done(input.active === "oui" ? "Article réactivé." : "Article arrêté.");
  }
);

export const replaceArticleAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({ articleId: id, replacementId: id }),
  },
  async (input, actor) => {
    await supply.replaceArticle(actor, input.articleId, input.replacementId);
    return done("Article remplacé.");
  }
);

export const createDepotAction = safeFormAction(
  {
    permission: "purchase:write",
    schema: z.object({
      code: required("Code requis"),
      name: required("Nom requis"),
      city: optionalText,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await createDepot(actor, input);
    return done("Dépôt créé.");
  }
);

export const updateDepotContactAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      depotId: id,
      contactName: optionalText,
      contactPhone: optionalText,
      isCentral: z.boolean(),
    }),
    prepare: (formData) => ({
      ...formValues(formData),
      isCentral: formData.has("isCentral"),
    }),
  },
  async ({ depotId, ...patch }, actor) => {
    await supply.updateDepotContact(actor, depotId, patch);
    return done("Contact enregistré.");
  }
);

// ── Inventaires ──────────────────────────────────────────────────

export const createRoundAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      title: required("Titre requis"),
      dueDate: requiredDate,
      ingredientIds: z.array(id),
    }),
    prepare: (formData) => ({
      ...formValues(formData),
      ingredientIds: formData.getAll("ingredientIds"),
    }),
  },
  async (input, actor) => {
    await supply.createRound(actor, input);
    return done("Inventaire demandé aux dépôts.");
  }
);

export const saveCountAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      roundId: id,
      depotId: id,
      countedOn: requiredDate,
      lines,
    }),
    prepare: withLines,
  },
  async (input, actor) => {
    await supply.saveCount(actor, input);
    return done("Comptage enregistré.");
  }
);

// ── Ruptures, packaging, calendriers ─────────────────────────────

export const createStockoutAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      ingredientId: required("Article requis").pipe(id),
      depotId: optionalId,
      startDate: requiredDate,
      expectedDate: optionalDate,
      notes: optionalText,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await supply.createStockout(actor, input);
    return done("Rupture signalée.");
  }
);

export const resolveStockoutAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({ stockoutId: id, resolvedDate: requiredDate }),
    prepare: formValues,
  },
  async (input, actor) => {
    await supply.updateStockout(actor, input.stockoutId, {
      resolvedDate: input.resolvedDate,
    });
    return done("Rupture résolue.");
  }
);

export const createPackagingAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      title: required("Titre requis"),
      targetDate: optionalDate,
      notes: optionalText,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await supply.createPackaging(actor, input);
    return done("Évolution ajoutée.");
  }
);

export const updatePackagingAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      packagingId: id,
      status: z.enum(["IDEE", "EN_TEST", "VALIDE", "DEPLOYE", "ABANDONNE"]),
      targetDate: optionalDate,
      notes: optionalText,
    }),
    prepare: formValues,
  },
  async ({ packagingId, ...patch }, actor) => {
    await supply.updatePackaging(actor, packagingId, patch);
    return done("Évolution mise à jour.");
  }
);

export const createCampaignAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      type: z.enum(["JOUETS", "MERCH"]),
      title: required("Titre requis"),
      startDate: requiredDate,
      orderDate: optionalDate,
      packDate: optionalDate,
      dispatchDate: optionalDate,
      quantity: z.coerce.number().int().positive("Quantité invalide").nullable(),
      notes: optionalText,
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await supply.createCampaign(actor, input);
    return done("Campagne créée.");
  }
);

export const setCampaignStatusAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      campaignId: id,
      status: z.enum([
        "A_COMMANDER",
        "COMMANDE",
        "CONDITIONNE",
        "REPARTI",
        "TERMINE",
      ]),
    }),
  },
  async (input, actor) => {
    await supply.setCampaignStatus(actor, input.campaignId, input.status);
    return done("Statut mis à jour.");
  }
);

// ── Comptes rendus ───────────────────────────────────────────────

export const createFollowUpAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      type: followUpType,
      date: requiredDate,
      title: required("Objet requis"),
      participants: optionalText,
      notes: optionalText,
      actions: optionalText,
      depotId: optionalId,
    }),
    prepare: (formData) => ({ depotId: null, ...formValues(formData) }),
  },
  async (input, actor) => {
    await supply.createFollowUp(actor, input);
    return done("Compte rendu enregistré.");
  }
);

export const deleteFollowUpAction = safeFormAction(
  { permission: "supply:write", schema: z.object({ followUpId: id }) },
  async (input, actor) => {
    await supply.deleteFollowUp(actor, input.followUpId);
    return done("Compte rendu supprimé.");
  }
);

// ── Statistiques fournisseurs ────────────────────────────────────

export const createStatSupplierAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      name: required("Nom requis"),
      email: z.string().email("E-mail invalide").nullable(),
      productIds: z.array(id),
    }),
    prepare: (formData) => ({
      ...formValues(formData),
      productIds: formData.getAll("productIds"),
    }),
  },
  async (input, actor) => {
    await supply.createStatSupplier(actor, input);
    return done("Fournisseur ajouté.");
  }
);

export const markStatsSentAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({ supplierId: id, quarter: required("Trimestre requis") }),
  },
  async (input, actor) => {
    await supply.markStatsSent(actor, input.supplierId, input.quarter);
    return done("Envoi enregistré.");
  }
);


export const importMercurialeAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({
      file: requiredFile,
      depotId: z.union([z.literal("TOUS"), id]),
      effectiveDate: requiredDate,
    }),
    prepare: formValues,
  },
  async ({ file, depotId, effectiveDate }, actor) => {
    const sheet = readTabularFile(
      Buffer.from(await file.arrayBuffer()),
      file.name,
      4
    );
    if ("error" in sheet) throw new Error(sheet.error);
    const parsed = parseMercuriale(sheet.rows);
    if (parsed.articles.length === 0) {
      throw new Error(parsed.errors[0] ?? "Aucun article dans le fichier.");
    }
    const report = await importMercuriale(actor, {
      articles: parsed.articles,
      depotId: depotId === "TOUS" ? null : depotId,
      effectiveDate,
      fileName: file.name,
    });
    revalidatePath("/achats/mercuriale");
    revalidatePath("/foodcost");
    const warnings = [...parsed.errors, ...report.warnings];
    return done(
      [
        `${parsed.articles.length} articles lus : ${report.created} créé(s), ${report.updated} mis à jour, ${report.prices} prix enregistré(s) sur ${report.depots} dépôt(s).`,
        report.withoutPrice > 0 ? `${report.withoutPrice} sans prix.` : "",
        report.withoutPack > 0
          ? `${report.withoutPack} sans quantité par colis.`
          : "",
        warnings.slice(0, 3).join(" "),
      ]
        .filter(Boolean)
        .join(" ")
    );
  }
);

export const createVersionAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({ label: required("Nom de version requis") }),
    prepare: formValues,
  },
  async ({ label }, actor) => {
    const version = await createVersion(actor, label);
    if (!version) {
      throw new Error("Rien n'a changé depuis la dernière version.");
    }
    revalidatePath("/achats/mercuriale/versions");
    return done(`Version ${version.number} enregistrée.`);
  }
);

export const restoreVersionAction = safeFormAction(
  {
    permission: "supply:write",
    schema: z.object({ versionId: id }),
    prepare: formValues,
  },
  async ({ versionId }, actor) => {
    const { restored, skipped } = await restoreVersionPrices(actor, versionId);
    revalidatePath("/achats/mercuriale", "layout");
    revalidatePath("/foodcost");
    return done(
      `${restored} prix rétabli(s).` +
        (skipped > 0 ? ` ${skipped} ignoré(s) : article arrêté ou unité changée.` : "")
    );
  }
);
