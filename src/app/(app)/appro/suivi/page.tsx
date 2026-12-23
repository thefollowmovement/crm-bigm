import type { Metadata } from "next";
import { Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { ActionButton, FormDialog } from "@/components/form-dialog";
import { Field, TextareaField } from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader, ViewTabs } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { FOLLOW_UP_TYPE_LABELS } from "@/lib/labels";
import { mondayOf } from "@/lib/supply";
import { listFollowUps, type FollowUpType } from "@/services/supply.service";

import { createFollowUpAction, deleteFollowUpAction } from "../actions";
import { DataTable } from "../ui";

export const metadata: Metadata = { title: "Visites, réunions & points" };

const TABS: FollowUpType[] = [
  "VISITE_CENTRALE",
  "REUNION_DPS",
  "POINT_UBER_EATS",
  "POINT_SAVOUR",
  "AUTRE",
];

export default async function FollowUpsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "supply:read")) return <AccessDenied />;

  const { type } = await searchParams;
  const kind = TABS.find((t) => t === type) ?? "VISITE_CENTRALE";
  const rows = await listFollowUps(user, kind);
  const canWrite = can(user, "supply:write");
  const today = todayParis();

  // Repère de rythme : visites du mois, ou point de la semaine.
  const thisMonth = rows.filter((r) => r.date.slice(0, 7) === today.slice(0, 7));
  const doneThisWeek = rows.some((r) => r.date >= mondayOf(today) && r.date <= today);
  const weekly = kind === "POINT_UBER_EATS" || kind === "POINT_SAVOUR";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Visites, réunions & points"
        description="Comptes rendus et actions décidées."
      >
        {kind === "VISITE_CENTRALE" ? (
          <Badge
            variant={thisMonth.length >= 3 ? "success" : "warning"}
            data-testid="visits-counter"
          >
            {thisMonth.length} visite(s) ce mois — objectif 3 à 4
          </Badge>
        ) : null}
        {weekly ? (
          <Badge variant={doneThisWeek ? "success" : "warning"}>
            {doneThisWeek ? "Point de la semaine fait" : "Point de la semaine à faire"}
          </Badge>
        ) : null}
        {canWrite ? (
          <FormDialog
            key={kind}
            action={createFollowUpAction}
            trigger={
              <>
                <Plus /> Nouveau compte rendu
              </>
            }
            title={FOLLOW_UP_TYPE_LABELS[kind]}
            hidden={{ type: kind }}
            testId="new-follow-up-button"
          >
            <Field label="Date" name="date" type="date" required defaultValue={today} />
            <Field label="Objet" name="title" required />
            <Field label="Participants" name="participants" />
            <TextareaField label="Compte rendu" name="notes" rows={4} />
            <TextareaField label="Actions à mener" name="actions" />
          </FormDialog>
        ) : null}
      </PageHeader>

      <ViewTabs
        active={kind}
        tabs={TABS.map((key) => ({
          key,
          label: FOLLOW_UP_TYPE_LABELS[key],
          href: `/appro/suivi?type=${key}`,
        }))}
      />

      <DataTable
        testId="follow-ups-table"
        head={["Date", "Compte rendu", "Actions à mener", ""]}
        count={rows.length}
        empty="Aucun compte rendu."
      >
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>{formatDateFr(row.date)}</TableCell>
            <TableCell>
              <div className="font-medium">{row.title}</div>
              {row.participants ? (
                <div className="text-xs text-muted-foreground">{row.participants}</div>
              ) : null}
              {row.notes ? (
                <div className="whitespace-pre-line text-sm">{row.notes}</div>
              ) : null}
            </TableCell>
            <TableCell className="whitespace-pre-line text-sm">
              {row.actions ?? "—"}
            </TableCell>
            <TableCell className="text-right">
              {canWrite ? (
                <ActionButton
                  action={deleteFollowUpAction}
                  hidden={{ followUpId: row.id }}
                  variant="ghost"
                  ariaLabel="Supprimer le compte rendu"
                >
                  Supprimer
                </ActionButton>
              ) : null}
            </TableCell>
          </TableRow>
        ))}
      </DataTable>
    </div>
  );
}
