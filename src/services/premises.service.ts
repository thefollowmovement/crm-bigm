import "server-only";

import { and, desc, eq, isNotNull, isNull, ne } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { fileAttachments, premises, premisesLeaseEvents } from "@/db/schema";
import { APPLICATION_DOCS } from "@/lib/site-study";
import { auditedInsert, auditedUpdate } from "@/lib/db/audited";
import { assertCan } from "@/lib/authz/guards";
import type { SessionUser } from "@/lib/auth/session";
import { saveUpload } from "@/lib/files/storage";
import { todayParis } from "@/lib/dates";

type PremisesRow = typeof premises.$inferSelect;

export async function listPremises(
  actor: SessionUser,
  filters: { status?: PremisesRow["status"] } = {}
) {
  assertCan(actor, "development:read");
  return db.query.premises.findMany({
    where: filters.status ? eq(premises.status, filters.status) : undefined,
    with: { agent: { columns: { id: true, name: true } } },
    orderBy: [desc(premises.createdAt)],
  });
}

export async function getPremises(actor: SessionUser, id: string) {
  assertCan(actor, "development:read");
  const row = await db.query.premises.findFirst({
    where: eq(premises.id, id),
    with: { agent: { columns: { id: true, name: true } } },
  });
  if (!row) return null;
  const attachments = await db.query.fileAttachments.findMany({
    where: and(
      eq(fileAttachments.entityType, "PREMISES"),
      eq(fileAttachments.entityId, id)
    ),
    columns: { id: true, originalName: true, mimeType: true },
  });
  return { ...row, attachments };
}

export type PremisesInput = {
  address: string;
  city: string;
  postalCode: string | null;
  surfaceM2: string | null;
  monthlyRent: string | null;
  leaseRights: string | null;
  status: PremisesRow["status"];
  agentId: string | null;
  source?: PremisesRow["source"];
  notes: string | null;
};

export async function createPremises(actor: SessionUser, input: PremisesInput) {
  assertCan(actor, "development:write");
  return auditedInsert({ id: actor.id }, premises, { ...input });
}

export async function updatePremises(
  actor: SessionUser,
  id: string,
  input: PremisesInput
) {
  assertCan(actor, "development:write");
  const existing = await db.query.premises.findFirst({ where: eq(premises.id, id) });
  if (!existing) throw new Error("Local introuvable.");
  return auditedUpdate({ id: actor.id }, premises, id, { ...input });
}

export async function attachPremisesFiles(
  actor: SessionUser,
  premisesId: string,
  files: File[]
) {
  assertCan(actor, "development:write");
  const existing = await db.query.premises.findFirst({
    where: eq(premises.id, premisesId),
  });
  if (!existing) throw new Error("Local introuvable.");
  for (const file of files) {
    await saveUpload(actor, file, { entityType: "PREMISES", entityId: premisesId });
  }
}

// ── Sites à l'étude et décisions go / no go (étape 55) ───────────

export type SiteDecision = NonNullable<PremisesRow["decision"]>;

// Sites sans décision et non écartés : ce qui reste à trancher.
export async function listSitesUnderStudy(actor: SessionUser) {
  assertCan(actor, "development:read");
  return db.query.premises.findMany({
    where: and(isNull(premises.decision), ne(premises.status, "ECARTE")),
    with: { agent: { columns: { id: true, name: true } } },
    orderBy: [desc(premises.createdAt)],
  });
}

export async function listSiteDecisions(actor: SessionUser) {
  assertCan(actor, "development:read");
  return db.query.premises.findMany({
    where: isNotNull(premises.decision),
    with: { decidedBy: { columns: { firstName: true, lastName: true } } },
    orderBy: [desc(premises.decisionDate), desc(premises.updatedAt)],
  });
}

// La direction tranche : go → site retenu, no go → site écarté.
export async function decideSite(
  actor: SessionUser,
  id: string,
  decision: SiteDecision,
  comment: string | null
) {
  assertCan(actor, "direction:cockpit");
  const existing = await db.query.premises.findFirst({
    where: eq(premises.id, id),
  });
  if (!existing) throw new Error("Local introuvable.");
  return auditedUpdate({ id: actor.id }, premises, id, {
    decision,
    decisionDate: todayParis(),
    decisionById: actor.id,
    decisionComment: comment,
    status: decision === "GO" ? "RETENU" : "ECARTE",
  });
}

export async function reopenSite(actor: SessionUser, id: string) {
  assertCan(actor, "direction:cockpit");
  const existing = await db.query.premises.findFirst({
    where: eq(premises.id, id),
  });
  if (!existing) throw new Error("Local introuvable.");
  return auditedUpdate({ id: actor.id }, premises, id, {
    decision: null,
    decisionDate: null,
    decisionById: null,
    decisionComment: null,
    status: "DISPONIBLE",
  });
}

// ── Instruction du site (étape 60, DEV-02 à DEV-08) ──────────────

export type PremisesStudyInput = Partial<
  Pick<
    PremisesRow,
    | "footfallScore"
    | "competitionScore"
    | "catchmentScore"
    | "accessibilityScore"
    | "fieldNotes"
    | "marketStudy"
    | "forecastRevenue"
    | "forecastFoodCostPct"
    | "forecastPayroll"
    | "forecastOtherFixed"
    | "forecastVariablePct"
    | "applicationDocs"
    | "offerDate"
    | "offerRent"
    | "offerFreeMonths"
    | "offerSteps"
    | "offerWorks"
    | "offerWorksAmount"
  >
>;

async function findPremises(id: string) {
  const row = await db.query.premises.findFirst({ where: eq(premises.id, id) });
  if (!row) throw new Error("Local introuvable.");
  return row;
}

export async function updatePremisesStudy(
  actor: SessionUser,
  id: string,
  patch: PremisesStudyInput
) {
  assertCan(actor, "development:write");
  await findPremises(id);
  const scores = [
    patch.footfallScore,
    patch.competitionScore,
    patch.catchmentScore,
    patch.accessibilityScore,
  ];
  if (scores.some((v) => v != null && (!Number.isInteger(v) || v < 1 || v > 5))) {
    throw new Error("Les notes vont de 1 à 5.");
  }
  if (patch.applicationDocs?.some((key) => !(key in APPLICATION_DOCS))) {
    throw new Error("Pièce de dossier inconnue.");
  }
  return auditedUpdate({ id: actor.id }, premises, id, patch);
}

// Avancement du bail : l'étape courante + une trace datée dans l'historique.
export async function addLeaseEvent(
  actor: SessionUser,
  premisesId: string,
  input: {
    stage: NonNullable<PremisesRow["leaseStage"]>;
    eventDate: string;
    notes: string | null;
  }
) {
  assertCan(actor, "development:write");
  await findPremises(premisesId);
  await auditedInsert({ id: actor.id }, premisesLeaseEvents, {
    premisesId,
    ...input,
    createdById: actor.id,
  });
  return auditedUpdate({ id: actor.id }, premises, premisesId, {
    leaseStage: input.stage,
  });
}

export async function listLeaseEvents(actor: SessionUser, premisesId: string) {
  assertCan(actor, "development:read");
  return db.query.premisesLeaseEvents.findMany({
    where: eq(premisesLeaseEvents.premisesId, premisesId),
    with: { createdBy: { columns: { firstName: true, lastName: true } } },
    orderBy: [
      desc(premisesLeaseEvents.eventDate),
      desc(premisesLeaseEvents.createdAt),
    ],
  });
}
