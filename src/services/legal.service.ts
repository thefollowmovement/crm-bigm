import "server-only";

import { and, asc, desc, eq, ne } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  fileAttachments,
  legalCaseEvents,
  legalCases,
  users,
} from "@/db/schema";
import { auditedInsert, auditedUpdate } from "@/lib/db/audited";
import { assertCan } from "@/lib/authz/guards";
import type { SessionUser } from "@/lib/auth/session";
import { saveUpload } from "@/lib/files/storage";
import { todayParis } from "@/lib/dates";
import { notify } from "@/services/notifications.service";

// Dossiers juridiques (arborescence DG, étape 55) : mises en demeure,
// procédures collectives, accords transactionnels, contentieux. Un accord
// transactionnel doit être validé par la direction avant exécution.

type CaseRow = typeof legalCases.$inferSelect;
export type LegalCaseType = CaseRow["type"];
export type LegalCaseStatus = CaseRow["status"];

export function legalReference(number: number): string {
  return `JUR-${String(number).padStart(6, "0")}`;
}

export async function listLegalCases(
  actor: SessionUser,
  filters: { type?: LegalCaseType; openOnly?: boolean; storeId?: string } = {}
) {
  assertCan(actor, "legal:read");
  const conditions = [
    filters.type ? eq(legalCases.type, filters.type) : undefined,
    filters.openOnly ? ne(legalCases.status, "CLOS") : undefined,
    filters.storeId ? eq(legalCases.storeId, filters.storeId) : undefined,
  ].filter((c): c is NonNullable<typeof c> => c !== undefined);
  return db.query.legalCases.findMany({
    where: conditions.length ? and(...conditions) : undefined,
    orderBy: [asc(legalCases.dueDate), desc(legalCases.number)],
    with: { store: { columns: { id: true, code: true, name: true } } },
  });
}

export async function getLegalCase(actor: SessionUser, id: string) {
  assertCan(actor, "legal:read");
  const row = await db.query.legalCases.findFirst({
    where: eq(legalCases.id, id),
    with: {
      store: { columns: { id: true, code: true, name: true } },
      events: {
        orderBy: [desc(legalCaseEvents.eventDate), desc(legalCaseEvents.createdAt)],
        with: { createdBy: { columns: { firstName: true, lastName: true } } },
      },
    },
  });
  if (!row) return null;
  const attachments = await db.query.fileAttachments.findMany({
    where: and(
      eq(fileAttachments.entityType, "LEGAL_CASE"),
      eq(fileAttachments.entityId, id)
    ),
    columns: { id: true, originalName: true, title: true },
  });
  const validatedBy = row.validatedById
    ? await db.query.users.findFirst({
        where: eq(users.id, row.validatedById),
        columns: { firstName: true, lastName: true },
      })
    : null;
  return { ...row, attachments, validatedBy: validatedBy ?? null };
}

export type LegalCaseInput = {
  type: LegalCaseType;
  title: string;
  storeId: string | null;
  counterparty: string | null;
  amount: string | null;
  openedOn: string;
  dueDate: string | null;
  description: string | null;
};

export async function createLegalCase(actor: SessionUser, input: LegalCaseInput) {
  assertCan(actor, "legal:write");
  // Un accord transactionnel naît « à valider » par la direction.
  const status: LegalCaseStatus =
    input.type === "ACCORD_TRANSACTIONNEL" ? "A_VALIDER" : "OUVERT";
  const row = await auditedInsert({ id: actor.id }, legalCases, {
    ...input,
    status,
    createdById: actor.id,
  });
  if (status === "A_VALIDER") {
    const directors = await db.query.users.findMany({
      where: and(eq(users.role, "DIRECTION"), eq(users.isActive, true)),
      columns: { id: true },
    });
    await notify(
      directors.map((d) => d.id).filter((id) => id !== actor.id),
      {
        type: "ALERTE",
        title: `Accord à valider — ${legalReference(row.number)}`,
        body: row.title,
        link: `/juridique/${row.id}`,
      }
    );
  }
  return row;
}

async function requireCase(id: string) {
  const row = await db.query.legalCases.findFirst({
    where: eq(legalCases.id, id),
  });
  if (!row) throw new Error("Dossier introuvable.");
  return row;
}

export async function updateLegalCase(
  actor: SessionUser,
  id: string,
  input: Omit<LegalCaseInput, "type" | "openedOn"> & {
    status: Exclude<LegalCaseStatus, "A_VALIDER">;
  }
) {
  assertCan(actor, "legal:write");
  const existing = await requireCase(id);
  if (existing.status === "A_VALIDER") {
    throw new Error("Ce dossier attend la validation de la direction.");
  }
  const closedOn =
    input.status === "CLOS" ? (existing.closedOn ?? todayParis()) : null;
  return auditedUpdate({ id: actor.id }, legalCases, id, { ...input, closedOn });
}

// Validation d'un accord par la direction : accepté → en cours d'exécution,
// refusé → retour en négociation (ouvert).
export async function decideAgreement(
  actor: SessionUser,
  id: string,
  approve: boolean
) {
  assertCan(actor, "direction:cockpit");
  assertCan(actor, "legal:write");
  const existing = await requireCase(id);
  if (existing.status !== "A_VALIDER") {
    throw new Error("Ce dossier n'attend pas de validation.");
  }
  const row = await auditedUpdate({ id: actor.id }, legalCases, id, {
    status: approve ? "EN_COURS" : "OUVERT",
    validatedById: approve ? actor.id : null,
    validatedAt: approve ? new Date() : null,
  });
  await auditedInsert({ id: actor.id }, legalCaseEvents, {
    caseId: id,
    eventDate: todayParis(),
    note: approve
      ? "Accord validé par la direction."
      : "Accord refusé par la direction.",
    createdById: actor.id,
  });
  if (existing.createdById !== actor.id) {
    await notify([existing.createdById], {
      type: "ALERTE",
      title: `Accord ${approve ? "validé" : "refusé"} — ${legalReference(existing.number)}`,
      body: existing.title,
      link: `/juridique/${id}`,
    });
  }
  return row;
}

export async function addLegalEvent(
  actor: SessionUser,
  caseId: string,
  input: { eventDate: string; note: string }
) {
  assertCan(actor, "legal:write");
  await requireCase(caseId);
  return auditedInsert({ id: actor.id }, legalCaseEvents, {
    caseId,
    ...input,
    createdById: actor.id,
  });
}

export async function attachLegalFile(
  actor: SessionUser,
  caseId: string,
  file: File,
  title: string | null
) {
  assertCan(actor, "legal:write");
  await requireCase(caseId);
  await saveUpload(actor, file, {
    entityType: "LEGAL_CASE",
    entityId: caseId,
    title,
  });
}
