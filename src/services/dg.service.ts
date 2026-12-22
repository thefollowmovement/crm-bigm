import "server-only";

import { and, asc, eq, inArray, isNull, lt, lte, ne } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  acctInvoices,
  acctStructures,
  actionPlans,
  commTasks,
  contracts,
  delistings,
  expenseClaims,
  legalCases,
  openingPlans,
  openingProjects,
  openingSteps,
  leaveRequests,
  premises,
  stores,
  supplierIncidents,
} from "@/db/schema";
import { assertCan } from "@/lib/authz/guards";
import { addDaysIso, addMonthsIso, formatDateFr, todayParis } from "@/lib/dates";
import { formatEUR, fromCents, toCents } from "@/lib/money";
import {
  CONTRACT_TYPE_LABELS,
  LEAVE_TYPE_LABELS,
  LEGAL_CASE_TYPE_LABELS,
  OPENING_PLAN_KIND_LABELS,
  OPENING_STEP_TYPE_LABELS,
} from "@/lib/labels";
import { formatPlanNumber } from "@/services/action-plans.service";
import { formatCommTaskNumber } from "@/services/comm-tasks.service";
import { legalReference } from "@/services/legal.service";
import { computeStoreAlerts } from "@/services/network-quality.service";
import type { SessionUser } from "@/lib/auth/session";

// Tableau de bord DG (étape 56) : « À valider » (tout ce qui attend une
// décision de la direction) et « Alertes » (tout ce qui dérape). Lectures
// seules, réservées à la direction.

export type DgItem = {
  id: string;
  title: string;
  detail: string;
  href: string;
};

export type DgSection = {
  key: string;
  label: string;
  // Page où traiter l'ensemble de la rubrique.
  href: string;
  items: DgItem[];
};

const storeLabel = (s: { code: string; name: string }) => `${s.code} — ${s.name}`;
const fullName = (p: { firstName: string; lastName: string }) =>
  `${p.firstName} ${p.lastName}`;

// ── À valider ────────────────────────────────────────────────────

export async function listPendingValidations(
  actor: SessionUser
): Promise<DgSection[]> {
  assertCan(actor, "direction:cockpit");
  const [accords, plans, delisted, sites, claims, leaves, actions, tasks] =
    await Promise.all([
      db.query.legalCases.findMany({
        where: eq(legalCases.status, "A_VALIDER"),
        orderBy: [asc(legalCases.openedOn)],
      }),
      db.query.openingPlans.findMany({
        where: eq(openingPlans.status, "A_VALIDER"),
        orderBy: [asc(openingPlans.createdAt)],
        with: { project: { with: { store: true } } },
      }),
      db.query.delistings.findMany({
        where: eq(delistings.status, "A_VALIDER"),
        orderBy: [asc(delistings.createdAt)],
      }),
      db.query.premises.findMany({
        where: and(isNull(premises.decision), ne(premises.status, "ECARTE")),
        orderBy: [asc(premises.createdAt)],
      }),
      db.query.expenseClaims.findMany({
        where: eq(expenseClaims.status, "DEMANDE"),
        orderBy: [asc(expenseClaims.createdAt)],
        with: { createdBy: { columns: { firstName: true, lastName: true } } },
      }),
      db.query.leaveRequests.findMany({
        where: eq(leaveRequests.status, "DEMANDEE"),
        orderBy: [asc(leaveRequests.startDate)],
        with: { employee: { columns: { firstName: true, lastName: true } } },
      }),
      db.query.actionPlans.findMany({
        where: eq(actionPlans.status, "TERMINE"),
        orderBy: [asc(actionPlans.number)],
        with: { store: { columns: { code: true, name: true } } },
      }),
      db.query.commTasks.findMany({
        where: eq(commTasks.status, "TERMINE"),
        orderBy: [asc(commTasks.number)],
      }),
    ]);

  return [
    {
      key: "accords",
      label: "Accords transactionnels",
      href: "/juridique?type=ACCORD_TRANSACTIONNEL",
      items: accords.map((a) => ({
        id: a.id,
        title: `${legalReference(a.number)} — ${a.title}`,
        detail: [a.counterparty, a.amount ? formatEUR(a.amount) : null]
          .filter(Boolean)
          .join(" · "),
        href: `/juridique/${a.id}`,
      })),
    },
    {
      key: "plans-ouverture",
      label: "Plans architecte et cuisine",
      href: "/developpement/ouvertures/plans",
      items: plans.map((p) => ({
        id: p.id,
        title: `${OPENING_PLAN_KIND_LABELS[p.kind]} v${p.version} — ${p.title}`,
        detail: storeLabel(p.project.store),
        href: "/developpement/ouvertures/plans",
      })),
    },
    {
      key: "dereferencements",
      label: "Déréférencements",
      href: "/fournisseurs/dereferencements",
      items: delisted.map((d) => ({
        id: d.id,
        title: d.productName
          ? `${d.supplierName} — ${d.productName}`
          : d.supplierName,
        detail: d.reason,
        href: "/fournisseurs/dereferencements",
      })),
    },
    {
      key: "sites",
      label: "Sites en attente de go / no go",
      href: "/developpement/sites",
      items: sites.map((s) => ({
        id: s.id,
        title: `${s.address}, ${s.city}`,
        detail: s.monthlyRent ? `Loyer ${formatEUR(s.monthlyRent)}` : "",
        href: `/developpement/locaux/${s.id}`,
      })),
    },
    {
      key: "notes-de-frais",
      label: "Notes de frais",
      href: "/animation/visites",
      items: claims.map((c) => ({
        id: c.id,
        title: c.title,
        detail: `${fullName(c.createdBy)} · ${formatEUR(c.amountTTC)}`,
        href: `/animation/visites/${c.visitId}`,
      })),
    },
    {
      key: "conges",
      label: "Congés",
      href: "/rh/conges",
      items: leaves.map((l) => ({
        id: l.id,
        title: `${fullName(l.employee)} — ${LEAVE_TYPE_LABELS[l.type]}`,
        detail: `Du ${formatDateFr(l.startDate)} au ${formatDateFr(l.endDate)}`,
        href: "/rh/conges",
      })),
    },
    {
      key: "plans-action",
      label: "Plans d'action terminés",
      href: "/animation/plans-action",
      items: actions.map((a) => ({
        id: a.id,
        title: `${formatPlanNumber(a.number)} — ${a.title}`,
        detail: storeLabel(a.store),
        href: `/animation/plans-action/${a.id}`,
      })),
    },
    {
      key: "communication",
      label: "Tâches communication terminées",
      href: "/communication",
      items: tasks.map((t) => ({
        id: t.id,
        title: `${formatCommTaskNumber(t.number)} — ${t.title}`,
        detail: "",
        href: `/communication/${t.id}`,
      })),
    },
  ];
}

export async function countPendingValidations(
  actor: SessionUser
): Promise<number> {
  const sections = await listPendingValidations(actor);
  return sections.reduce((sum, s) => sum + s.items.length, 0);
}

// ── Alertes ──────────────────────────────────────────────────────

export async function listDgAlerts(
  actor: SessionUser,
  today = todayParis()
): Promise<DgSection[]> {
  assertCan(actor, "direction:cockpit");
  const [storeAlerts, cases, unpaid, ending, steps, latePlans, incidents] =
    await Promise.all([
      computeStoreAlerts(today),
      db.query.legalCases.findMany({
        where: and(
          ne(legalCases.status, "CLOS"),
          lte(legalCases.dueDate, addDaysIso(today, 15))
        ),
        orderBy: [asc(legalCases.dueDate)],
      }),
      db
        .select({
          structureId: acctStructures.id,
          name: acctStructures.name,
          code: acctStructures.code,
          amountTTC: acctInvoices.amountTTC,
          status: acctInvoices.status,
          dueDate: acctInvoices.dueDate,
        })
        .from(acctInvoices)
        .innerJoin(
          acctStructures,
          eq(acctInvoices.structureId, acctStructures.id)
        )
        .where(
          and(
            eq(acctInvoices.accountClass, "PRODUIT"),
            inArray(acctInvoices.status, ["IMPAYEE", "EN_RETARD", "EN_ATTENTE"])
          )
        ),
      db.query.contracts.findMany({
        where: and(
          inArray(contracts.status, ["ACTIF", "EXPIRE"]),
          lte(contracts.endDate, addMonthsIso(today, 6))
        ),
        orderBy: [asc(contracts.endDate)],
        with: { store: { columns: { code: true, name: true } } },
      }),
      db
        .select({
          id: openingSteps.id,
          step: openingSteps.step,
          plannedDate: openingSteps.plannedDate,
          projectId: openingProjects.id,
          code: stores.code,
          name: stores.name,
        })
        .from(openingSteps)
        .innerJoin(openingProjects, eq(openingSteps.projectId, openingProjects.id))
        .innerJoin(stores, eq(openingProjects.storeId, stores.id))
        .where(
          and(
            eq(openingProjects.status, "EN_COURS"),
            ne(openingSteps.status, "TERMINEE"),
            lt(openingSteps.plannedDate, today)
          )
        )
        .orderBy(asc(openingSteps.plannedDate)),
      db.query.actionPlans.findMany({
        where: and(
          inArray(actionPlans.status, ["A_FAIRE", "EN_COURS"]),
          lt(actionPlans.dueDate, today)
        ),
        orderBy: [asc(actionPlans.dueDate)],
        with: { store: { columns: { code: true, name: true } } },
      }),
      db.query.supplierIncidents.findMany({
        where: and(
          eq(supplierIncidents.severity, "CRITIQUE"),
          ne(supplierIncidents.status, "RESOLU")
        ),
        orderBy: [asc(supplierIncidents.occurredOn)],
      }),
    ]);

  // Impayés cumulés par client (mêmes règles que la vue « Impayés »).
  const debts = new Map<
    string,
    { name: string; code: string; cents: number; count: number }
  >();
  for (const row of unpaid) {
    const overdue =
      row.status !== "EN_ATTENTE" || (row.dueDate !== null && row.dueDate < today);
    if (!overdue) continue;
    const debt = debts.get(row.structureId) ?? {
      name: row.name,
      code: row.code,
      cents: 0,
      count: 0,
    };
    debt.cents += toCents(row.amountTTC);
    debt.count += 1;
    debts.set(row.structureId, debt);
  }

  return [
    {
      key: "franchises",
      label: "Franchisés en alerte",
      href: "/reseau/alertes-franchises",
      items: storeAlerts.map((s) => ({
        id: s.storeId,
        title: storeLabel(s),
        detail: s.reasons.map((r) => r.label).join(" · "),
        href: `/boutiques/${s.storeId}`,
      })),
    },
    {
      key: "impayes",
      label: "Impayés par client",
      href: "/compta/factures?vue=impayes",
      items: [...debts.entries()]
        .sort(([, a], [, b]) => b.cents - a.cents)
        .map(([id, d]) => ({
          id,
          title: `${d.code} — ${d.name}`,
          detail: `${formatEUR(fromCents(d.cents))} · ${d.count} pièce${d.count > 1 ? "s" : ""}`,
          href: `/compta/structures/${id}`,
        })),
    },
    {
      key: "juridique",
      label: "Échéances juridiques (15 jours ou dépassées)",
      href: "/juridique?vue=ouverts",
      items: cases.map((c) => ({
        id: c.id,
        title: `${legalReference(c.number)} — ${c.title}`,
        detail: `${LEGAL_CASE_TYPE_LABELS[c.type]} · échéance ${formatDateFr(c.dueDate)}`,
        href: `/juridique/${c.id}`,
      })),
    },
    {
      key: "contrats",
      label: "Contrats arrivant à échéance (6 mois)",
      href: "/contrats?vue=renouvellements",
      items: ending.map((c) => ({
        id: c.id,
        title: `${CONTRACT_TYPE_LABELS[c.type]} ${c.reference ?? ""}`.trim(),
        detail: `${storeLabel(c.store)} · fin ${formatDateFr(c.endDate)}`,
        href: `/contrats/${c.id}`,
      })),
    },
    {
      key: "ouvertures",
      label: "Jalons d'ouverture en retard",
      href: "/developpement/ouvertures",
      items: steps.map((s) => ({
        id: s.id,
        title: `${storeLabel(s)} — ${OPENING_STEP_TYPE_LABELS[s.step]}`,
        detail: `Prévu le ${formatDateFr(s.plannedDate)}`,
        href: `/developpement/ouvertures/${s.projectId}`,
      })),
    },
    {
      key: "plans-action",
      label: "Plans d'action en retard",
      href: "/animation/plans-action",
      items: latePlans.map((p) => ({
        id: p.id,
        title: `${formatPlanNumber(p.number)} — ${p.title}`,
        detail: `${storeLabel(p.store)} · échéance ${formatDateFr(p.dueDate)}`,
        href: `/animation/plans-action/${p.id}`,
      })),
    },
    {
      key: "incidents",
      label: "Incidents fournisseurs critiques",
      href: "/fournisseurs/incidents?vue=ouverts",
      items: incidents.map((i) => ({
        id: i.id,
        title: i.supplierName,
        detail: `${formatDateFr(i.occurredOn)} · ${i.description}`,
        href: "/fournisseurs/incidents?vue=ouverts",
      })),
    },
  ];
}
