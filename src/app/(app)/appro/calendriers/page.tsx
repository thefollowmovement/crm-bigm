import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { ActionForm, FormDialog } from "@/components/form-dialog";
import { Field, TextareaField, selectClassName } from "@/components/form-fields";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader, ViewTabs } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { CAMPAIGN_STATUS_LABELS, CAMPAIGN_TYPE_LABELS } from "@/lib/labels";
import { formatMilli } from "@/lib/supply";
import { listCampaigns } from "@/services/supply.service";

import { createCampaignAction, setCampaignStatusAction } from "../actions";
import { DataTable } from "../ui";

export const metadata: Metadata = { title: "Calendriers d'approvisionnement" };

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "supply:read")) return <AccessDenied />;

  const { type } = await searchParams;
  const kind = type === "MERCH" ? "MERCH" : "JOUETS";
  const rows = await listCampaigns(user, kind);
  const canWrite = can(user, "supply:write");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendriers d'approvisionnement"
        description={
          <>
            Commande, conditionnement, répartition par dépôt et stock restant. La
            répartition se saisit dans les{" "}
            <Link href="/appro/commandes?nature=DISPATCH" className="underline">
              dispatchs
            </Link>
            .
          </>
        }
      >
        {canWrite ? (
          <FormDialog
            key={kind}
            action={createCampaignAction}
            trigger={
              <>
                <Plus /> Nouvelle campagne
              </>
            }
            title={CAMPAIGN_TYPE_LABELS[kind]}
            hidden={{ type: kind }}
            testId="new-campaign-button"
            submitLabel="Créer la campagne"
          >
            <Field
              label="Titre"
              name="title"
              required
              placeholder={kind === "MERCH" ? "Mugs et casquettes" : "Puzzles"}
            />
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Début de campagne"
                name="startDate"
                type="date"
                required
                defaultValue={todayParis()}
              />
              <Field label="Quantité totale" name="quantity" inputMode="numeric" />
              <Field label="Commande avant le" name="orderDate" type="date" />
              <Field label="Conditionnement" name="packDate" type="date" />
              <Field label="Répartition" name="dispatchDate" type="date" />
            </div>
            <TextareaField label="Note" name="notes" rows={2} />
          </FormDialog>
        ) : null}
      </PageHeader>

      <ViewTabs
        active={kind}
        tabs={Object.entries(CAMPAIGN_TYPE_LABELS).map(([key, label]) => ({
          key,
          label,
          href: `/appro/calendriers?type=${key}`,
        }))}
      />

      <DataTable
        testId="campaigns-table"
        head={["Campagne", "Calendrier", "Répartition par dépôt", "Stock restant", "Statut"]}
        count={rows.length}
        empty="Aucune campagne."
      >
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="font-medium">
              {row.title}
              <div className="text-xs font-normal text-muted-foreground">
                Début le {formatDateFr(row.startDate)}
                {row.quantity ? ` · ${row.quantity} unités` : ""}
              </div>
              {row.notes ? (
                <div className="text-xs font-normal text-muted-foreground">
                  {row.notes}
                </div>
              ) : null}
            </TableCell>
            <TableCell className="text-sm">
              <div>Commande : {formatDateFr(row.orderDate)}</div>
              <div>Conditionnement : {formatDateFr(row.packDate)}</div>
              <div>Répartition : {formatDateFr(row.dispatchDate)}</div>
            </TableCell>
            <TableCell className="text-sm">
              {row.byDepot.length === 0
                ? "—"
                : row.byDepot.map((d) => (
                    <div key={d.depot}>
                      {d.depot} : {formatMilli(d.milli)}
                    </div>
                  ))}
            </TableCell>
            <TableCell className="tabular-nums">
              {row.remaining === null ? "—" : formatMilli(row.remaining)}
            </TableCell>
            <TableCell>
              {canWrite ? (
                <ActionForm
                  key={row.status}
                  action={setCampaignStatusAction}
                  hidden={{ campaignId: row.id }}
                  submitLabel="OK"
                  className="flex items-center gap-1.5"
                >
                  <select
                    name="status"
                    defaultValue={row.status}
                    aria-label="Statut de la campagne"
                    className={`${selectClassName} w-36`}
                  >
                    {Object.entries(CAMPAIGN_STATUS_LABELS).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </ActionForm>
              ) : (
                CAMPAIGN_STATUS_LABELS[row.status]
              )}
            </TableCell>
          </TableRow>
        ))}
      </DataTable>
    </div>
  );
}
