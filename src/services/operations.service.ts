import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  productOperationItems,
  productOperations,
  products,
  stores,
} from "@/db/schema";
import { auditedInsert, auditedUpdate } from "@/lib/db/audited";
import { assertCan } from "@/lib/authz/guards";
import { PLATFORM_LABELS } from "@/lib/labels";
import type { SessionUser } from "@/lib/auth/session";

// Produits promotionnels (CDG-02), stratégies promotionnelles (SUC-04) et
// mise en place des nouveaux produits sur les bornes (REL-02).

type Operation = typeof productOperations.$inferSelect;
export type OperationKind = Operation["kind"];
export type OperationChannel =
  (typeof productOperationItems.$inferSelect)["channel"];

export async function listOperations(actor: SessionUser, kind?: OperationKind) {
  assertCan(actor, "operation:read");
  return db.query.productOperations.findMany({
    where: kind ? eq(productOperations.kind, kind) : undefined,
    with: {
      product: { columns: { name: true } },
      items: { columns: { done: true, channel: true } },
    },
    orderBy: [desc(productOperations.startDate), desc(productOperations.createdAt)],
  });
}

// Produits proposés à la saisie (sans exiger le droit sur les ventes).
export async function listOperationProducts(actor: SessionUser) {
  assertCan(actor, "operation:write");
  return db.query.products.findMany({
    where: eq(products.isActive, true),
    columns: { id: true, name: true },
    orderBy: [asc(products.name)],
  });
}

export async function getOperation(actor: SessionUser, id: string) {
  assertCan(actor, "operation:read");
  return db.query.productOperations.findFirst({
    where: eq(productOperations.id, id),
    with: {
      product: { columns: { name: true } },
      items: {
        orderBy: [
          asc(productOperationItems.channel),
          asc(productOperationItems.label),
        ],
      },
    },
  });
}

export type OperationInput = {
  kind: OperationKind;
  title: string;
  description: string | null;
  productId: string | null;
  promoPrice: string | null;
  startDate: string;
  endDate: string | null;
  objective: string | null;
  channels: OperationChannel[];
  // Bornes : quelles boutiques ouvertes équiper.
  borneScope: "TOUTES" | "SUCCURSALES";
};

// Lignes de mise en place générées à la création, selon les canaux cochés.
async function buildItems(input: OperationInput) {
  const items: { channel: OperationChannel; label: string }[] = [];
  if (input.channels.includes("SUR_PLACE")) {
    items.push(
      { channel: "SUR_PLACE", label: "Affichage et PLV en boutique" },
      { channel: "SUR_PLACE", label: "Saisie en caisse" },
      { channel: "SUR_PLACE", label: "Équipes informées et formées" }
    );
  }
  if (input.channels.includes("PLATEFORME")) {
    for (const key of ["UBER_EATS", "DELIVEROO", "JUST_EAT"]) {
      items.push({ channel: "PLATEFORME", label: PLATFORM_LABELS[key] });
    }
  }
  if (input.channels.includes("BORNE")) {
    const open = await db.query.stores.findMany({
      where: and(
        eq(stores.status, "OUVERTE"),
        input.borneScope === "SUCCURSALES"
          ? eq(stores.type, "SUCCURSALE")
          : undefined
      ),
      columns: { code: true, name: true },
      orderBy: [asc(stores.code)],
    });
    for (const store of open) {
      items.push({ channel: "BORNE", label: `Borne — ${store.code} ${store.name}` });
    }
  }
  return items;
}

export async function createOperation(actor: SessionUser, input: OperationInput) {
  assertCan(actor, "operation:write");
  if (input.endDate !== null && input.endDate < input.startDate) {
    throw new Error("La date de fin précède la date de début.");
  }
  const { channels, borneScope, ...values } = input;
  const operation = await auditedInsert({ id: actor.id }, productOperations, {
    ...values,
    createdById: actor.id,
  });
  for (const item of await buildItems({ ...input, channels, borneScope })) {
    await auditedInsert({ id: actor.id }, productOperationItems, {
      operationId: operation.id,
      ...item,
    });
  }
  return operation;
}

async function findOperation(id: string) {
  const row = await db.query.productOperations.findFirst({
    where: eq(productOperations.id, id),
  });
  if (!row) throw new Error("Opération introuvable.");
  return row;
}

export async function updateOperation(
  actor: SessionUser,
  id: string,
  patch: Partial<Pick<Operation, "result" | "isCancelled" | "endDate">>
) {
  assertCan(actor, "operation:write");
  const existing = await findOperation(id);
  if (patch.endDate && patch.endDate < existing.startDate) {
    throw new Error("La date de fin précède la date de début.");
  }
  return auditedUpdate({ id: actor.id }, productOperations, id, patch);
}

export async function addOperationItem(
  actor: SessionUser,
  operationId: string,
  input: { channel: OperationChannel; label: string }
) {
  assertCan(actor, "operation:write");
  await findOperation(operationId);
  return auditedInsert({ id: actor.id }, productOperationItems, {
    operationId,
    ...input,
  });
}

export async function setOperationItemDone(
  actor: SessionUser,
  itemId: string,
  done: boolean
) {
  assertCan(actor, "operation:write");
  const item = await db.query.productOperationItems.findFirst({
    where: eq(productOperationItems.id, itemId),
  });
  if (!item) throw new Error("Ligne introuvable.");
  return auditedUpdate({ id: actor.id }, productOperationItems, itemId, {
    done,
    doneAt: done ? new Date() : null,
    doneById: done ? actor.id : null,
  });
}
