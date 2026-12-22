import "server-only";

import { and, desc, eq, inArray } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  fileAttachments,
  openingPlans,
  openingProjects,
} from "@/db/schema";
import { auditedInsert, auditedUpdate } from "@/lib/db/audited";
import { accessibleStoreIds, assertCan } from "@/lib/authz/guards";
import type { SessionUser } from "@/lib/auth/session";
import { saveUpload } from "@/lib/files/storage";
import { notify } from "@/services/notifications.service";
import { OPENING_PLAN_KIND_LABELS } from "@/lib/labels";

// Plans architecte et cuisine d'un projet d'ouverture (arborescence DG,
// étape 55) : dépôt par le développement, validation par la direction.

export type OpeningPlanKind = (typeof openingPlans.$inferSelect)["kind"];

export async function listOpeningPlans(
  actor: SessionUser,
  filters: { pendingOnly?: boolean } = {}
) {
  assertCan(actor, "opening:read");
  const scoped = await accessibleStoreIds(actor);
  const rows = await db.query.openingPlans.findMany({
    where: filters.pendingOnly
      ? eq(openingPlans.status, "A_VALIDER")
      : undefined,
    orderBy: [desc(openingPlans.createdAt)],
    with: {
      project: {
        columns: { id: true, storeId: true },
        with: { store: { columns: { id: true, code: true, name: true } } },
      },
    },
  });
  // Un franchisé ne voit que les plans de ses boutiques.
  const visible =
    scoped === null
      ? rows
      : rows.filter((r) => scoped.includes(r.project.storeId));
  const ids = visible.map((r) => r.id);
  const files = ids.length
    ? await db.query.fileAttachments.findMany({
        where: and(
          eq(fileAttachments.entityType, "OPENING_PLAN"),
          inArray(fileAttachments.entityId, ids)
        ),
        columns: { id: true, entityId: true, originalName: true },
      })
    : [];
  return visible.map((row) => ({
    ...row,
    attachments: files.filter((f) => f.entityId === row.id),
  }));
}

export async function addOpeningPlan(
  actor: SessionUser,
  input: {
    projectId: string;
    kind: OpeningPlanKind;
    title: string;
    file: File;
  }
) {
  assertCan(actor, "opening:write");
  const project = await db.query.openingProjects.findFirst({
    where: eq(openingProjects.id, input.projectId),
  });
  if (!project) throw new Error("Projet d'ouverture introuvable.");
  // Version suivante pour ce projet et ce type de plan.
  const last = await db.query.openingPlans.findFirst({
    where: and(
      eq(openingPlans.projectId, input.projectId),
      eq(openingPlans.kind, input.kind)
    ),
    orderBy: [desc(openingPlans.version)],
  });
  const row = await auditedInsert({ id: actor.id }, openingPlans, {
    projectId: input.projectId,
    kind: input.kind,
    title: input.title,
    version: (last?.version ?? 0) + 1,
    createdById: actor.id,
  });
  await saveUpload(actor, input.file, {
    entityType: "OPENING_PLAN",
    entityId: row.id,
  });
  return row;
}

export async function decideOpeningPlan(
  actor: SessionUser,
  id: string,
  approve: boolean,
  comment: string | null
) {
  assertCan(actor, "direction:cockpit");
  const existing = await db.query.openingPlans.findFirst({
    where: eq(openingPlans.id, id),
  });
  if (!existing) throw new Error("Plan introuvable.");
  if (existing.status !== "A_VALIDER") {
    throw new Error("Ce plan a déjà été traité.");
  }
  if (!approve && !comment) {
    throw new Error("Indiquez le motif du refus.");
  }
  const row = await auditedUpdate({ id: actor.id }, openingPlans, id, {
    status: approve ? "VALIDE" : "REFUSE",
    comment,
    decidedById: actor.id,
    decidedAt: new Date(),
  });
  if (existing.createdById !== actor.id) {
    await notify([existing.createdById], {
      type: "OUVERTURE",
      title: `${OPENING_PLAN_KIND_LABELS[existing.kind]} ${approve ? "validé" : "refusé"}`,
      body: comment ?? existing.title,
      link: "/developpement/ouvertures/plans",
    });
  }
  return row;
}
