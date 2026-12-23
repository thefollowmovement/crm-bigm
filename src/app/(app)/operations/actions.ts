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
import { safeFormAction } from "@/lib/actions/safe-action";
import {
  addOperationItem,
  createOperation,
  setOperationItemDone,
  updateOperation,
} from "@/services/operations.service";

const kind = z.enum(["PROMOTION", "STRATEGIE", "NOUVEAU_PRODUIT"]);
const channel = z.enum(["SUR_PLACE", "PLATEFORME", "BORNE"]);
const operationId = z.string().uuid();

function refresh(id?: string) {
  revalidatePath("/operations");
  if (id) revalidatePath(`/operations/${id}`);
}

const createSchema = z.object({
  kind,
  title: z.string({ message: "Titre requis" }).trim().min(1, "Titre requis"),
  description: optionalText,
  productId: z.string().uuid().nullable(),
  promoPrice: decimalString.nullable(),
  startDate: requiredDate,
  endDate: optionalDate,
  objective: optionalText,
  channels: z.array(channel),
  borneScope: z.enum(["TOUTES", "SUCCURSALES"]),
});

export const createOperationAction = safeFormAction(
  {
    permission: "operation:write",
    schema: createSchema,
    prepare: (formData) => ({
      productId: null,
      promoPrice: null,
      ...formValues(formData),
      channels: formData.getAll("channels"),
    }),
  },
  async (input, actor) => {
    await createOperation(actor, input);
    refresh();
    return "Opération créée : cochez la mise en place au fur et à mesure.";
  }
);

export const addOperationItemAction = safeFormAction(
  {
    permission: "operation:write",
    schema: z.object({
      operationId,
      channel,
      label: z.string({ message: "Libellé requis" }).min(1, "Libellé requis"),
    }),
    prepare: formValues,
  },
  async ({ operationId: id, ...input }, actor) => {
    await addOperationItem(actor, id, input);
    refresh(id);
    return "Ligne ajoutée.";
  }
);

export const toggleOperationItemAction = safeFormAction(
  {
    permission: "operation:write",
    schema: z.object({
      operationId,
      itemId: z.string().uuid(),
      done: z.enum(["oui", "non"]),
    }),
    prepare: formValues,
  },
  async (input, actor) => {
    await setOperationItemDone(actor, input.itemId, input.done === "oui");
    refresh(input.operationId);
    return "Mise en place mise à jour.";
  }
);

export const saveOperationResultAction = safeFormAction(
  {
    permission: "operation:write",
    schema: z.object({ operationId, result: optionalText, endDate: optionalDate }),
    prepare: formValues,
  },
  async ({ operationId: id, ...patch }, actor) => {
    await updateOperation(actor, id, patch);
    refresh(id);
    return "Résultat enregistré.";
  }
);

export const cancelOperationAction = safeFormAction(
  {
    permission: "operation:write",
    schema: z.object({ operationId, cancelled: z.enum(["oui", "non"]) }),
    prepare: formValues,
  },
  async (input, actor) => {
    await updateOperation(actor, input.operationId, {
      isCancelled: input.cancelled === "oui",
    });
    refresh(input.operationId);
    return "Opération mise à jour.";
  }
);
