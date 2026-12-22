import type { Metadata } from "next";
import Link from "next/link";
import { Paperclip, Plus } from "lucide-react";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import {
  OPENING_PLAN_KIND_LABELS,
  REVIEW_STATUS_LABELS,
} from "@/lib/labels";
import { listOpeningPlans } from "@/services/opening-plans.service";
import { listProjects } from "@/services/openings.service";
import { AccessDenied } from "@/components/access-denied";
import { Field, SelectField } from "@/components/form-fields";
import { ActionButton, FormDialog } from "@/components/form-dialog";
import { PageHeader } from "@/components/view-tabs";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { addOpeningPlanAction, decideOpeningPlanAction } from "./actions";

export const metadata: Metadata = { title: "Plans architecte et cuisine" };

export default async function OpeningPlansPage() {
  const user = await requireUser();
  if (!can(user, "opening:read")) return <AccessDenied />;
  const canWrite = can(user, "opening:write");
  const canDecide = can(user, "direction:cockpit");
  const [rows, projects] = await Promise.all([
    listOpeningPlans(user),
    canWrite ? listProjects(user) : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Plans architecte et cuisine"
        description="Plans des ouvertures en cours, versionnés et validés par la direction."
      >
        {canWrite ? (
          <FormDialog
            action={addOpeningPlanAction}
            title="Déposer un plan"
            testId="new-opening-plan"
            submitLabel="Déposer"
            trigger={
              <>
                <Plus /> Déposer un plan
              </>
            }
          >
            <SelectField
              label="Ouverture"
              name="projectId"
              required
              placeholder="Choisir…"
              options={projects.map((p) => ({
                value: p.id,
                label: `${p.store.code} — ${p.store.name}`,
              }))}
            />
            <SelectField
              label="Type de plan"
              name="kind"
              options={OPENING_PLAN_KIND_LABELS}
            />
            <Field label="Titre" name="title" required />
            <Field label="Fichier" name="file" type="file" required />
          </FormDialog>
        ) : null}
      </PageHeader>

      <div className="rounded-xl border bg-card">
        <Table data-testid="opening-plans-table">
          <TableHeader>
            <TableRow>
              <TableHead>Ouverture</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Fichier</TableHead>
              <TableHead>Statut</TableHead>
              {canDecide ? <TableHead /> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canDecide ? 6 : 5}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucun plan déposé.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link
                      href={`/developpement/ouvertures/${row.project.id}`}
                      className="font-medium text-brand hover:underline"
                    >
                      {row.project.store.code} — {row.project.store.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {OPENING_PLAN_KIND_LABELS[row.kind]}
                    <div className="text-xs text-muted-foreground">{row.title}</div>
                  </TableCell>
                  <TableCell>v{row.version}</TableCell>
                  <TableCell>
                    {row.attachments.map((a) => (
                      <a
                        key={a.id}
                        href={`/api/files/${a.id}`}
                        className="inline-flex items-center gap-1 text-sm underline-offset-2 hover:underline"
                      >
                        <Paperclip className="h-3.5 w-3.5" /> {a.originalName}
                      </a>
                    ))}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.status === "VALIDE"
                          ? "success"
                          : row.status === "REFUSE"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {REVIEW_STATUS_LABELS[row.status]}
                    </Badge>
                    {row.comment ? (
                      <div className="mt-1 text-xs text-muted-foreground">
                        {row.comment}
                      </div>
                    ) : null}
                  </TableCell>
                  {canDecide ? (
                    <TableCell className="text-right">
                      {row.status === "A_VALIDER" ? (
                        <div className="flex flex-wrap justify-end gap-2">
                          <ActionButton
                            action={decideOpeningPlanAction}
                            hidden={{ id: row.id, decision: "VALIDER" }}
                            variant="default"
                          >
                            Valider
                          </ActionButton>
                          <ActionButton
                            action={decideOpeningPlanAction}
                            hidden={{ id: row.id, decision: "REFUSER" }}
                            comment="Motif du refus"
                          >
                            Refuser
                          </ActionButton>
                        </div>
                      ) : null}
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
