import "server-only";

import { and, asc, eq, ne } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { softwareRegistry, storeTools, stores } from "@/db/schema";
import { auditedInsert, auditedUpdate } from "@/lib/db/audited";
import { assertCan } from "@/lib/authz/guards";
import type { SessionUser } from "@/lib/auth/session";

// Outils et digital (arborescence DG, étape 55) : POS/KDS, app checklist
// d'ouverture, fidélité, menu boards — logiciels rattachés (registre) et
// déploiement boutique par boutique.

export type DigitalTool = (typeof storeTools.$inferSelect)["tool"];
export type StoreToolStatus = (typeof storeTools.$inferSelect)["status"];

export async function getToolBoard(actor: SessionUser, tool: DigitalTool) {
  assertCan(actor, "software:read");
  const [software, storeRows, deployments] = await Promise.all([
    db.query.softwareRegistry.findMany({
      where: and(
        eq(softwareRegistry.toolKey, tool),
        eq(softwareRegistry.isActive, true)
      ),
      columns: { id: true, name: true, purpose: true, url: true },
      orderBy: [asc(softwareRegistry.name)],
    }),
    db.query.stores.findMany({
      where: ne(stores.status, "FERMEE"),
      columns: { id: true, code: true, name: true, status: true },
      orderBy: [asc(stores.code)],
    }),
    db.query.storeTools.findMany({ where: eq(storeTools.tool, tool) }),
  ]);
  const byStore = new Map(deployments.map((d) => [d.storeId, d]));
  const rows = storeRows.map((store) => {
    const deployment = byStore.get(store.id);
    return {
      store,
      status: deployment?.status ?? ("NON_EQUIPE" as StoreToolStatus),
      provider: deployment?.provider ?? null,
      installedOn: deployment?.installedOn ?? null,
      notes: deployment?.notes ?? null,
    };
  });
  return {
    software,
    rows,
    equipped: rows.filter((r) => r.status === "EQUIPE").length,
    planned: rows.filter((r) => r.status === "PLANIFIE").length,
  };
}

export async function setStoreTool(
  actor: SessionUser,
  input: {
    storeId: string;
    tool: DigitalTool;
    status: StoreToolStatus;
    provider: string | null;
    installedOn: string | null;
    notes: string | null;
  }
) {
  assertCan(actor, "software:write");
  const store = await db.query.stores.findFirst({
    where: eq(stores.id, input.storeId),
    columns: { id: true },
  });
  if (!store) throw new Error("Boutique introuvable.");
  const existing = await db.query.storeTools.findFirst({
    where: and(
      eq(storeTools.storeId, input.storeId),
      eq(storeTools.tool, input.tool)
    ),
  });
  return existing
    ? auditedUpdate({ id: actor.id }, storeTools, existing.id, input)
    : auditedInsert({ id: actor.id }, storeTools, input);
}
