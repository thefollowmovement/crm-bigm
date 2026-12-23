import type { Metadata } from "next";
import { Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { ActionForm, FormDialog } from "@/components/form-dialog";
import {
  Field,
  SelectField,
  TextareaField,
  selectClassName,
} from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { daysBetweenIso, formatDateFr, todayParis } from "@/lib/dates";
import {
  listArticles,
  listStockouts,
  listSupplyDepots,
} from "@/services/supply.service";

import { createStockoutAction, resolveStockoutAction } from "../actions";
import { DataTable } from "../ui";

export const metadata: Metadata = { title: "Ruptures" };

export default async function StockoutsPage() {
  const user = await requireUser();
  if (!can(user, "supply:read")) return <AccessDenied />;

  const [rows, articles, depots] = await Promise.all([
    listStockouts(user),
    listArticles(user),
    listSupplyDepots(user),
  ]);
  const canWrite = can(user, "supply:write");
  const today = todayParis();

  return (
    <div className="space-y-6">
      <PageHeader title="Ruptures" description="Ruptures à gérer avec la centrale DPS.">
        {canWrite ? (
          <FormDialog
            action={createStockoutAction}
            trigger={
              <>
                <Plus /> Signaler une rupture
              </>
            }
            title="Signaler une rupture"
            testId="new-stockout-button"
            submitLabel="Signaler"
          >
            <SelectField
              label="Article"
              name="ingredientId"
              options={articles.map((a) => ({ value: a.id, label: a.name }))}
              placeholder="Choisir…"
              required
            />
            <SelectField
              label="Dépôt"
              name="depotId"
              options={depots.map((d) => ({ value: d.id, label: d.name }))}
              placeholder="Centrale / tous les dépôts"
            />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Depuis le" name="startDate" type="date" required defaultValue={today} />
              <Field label="Retour prévu" name="expectedDate" type="date" />
            </div>
            <TextareaField label="Note" name="notes" rows={2} />
          </FormDialog>
        ) : null}
      </PageHeader>

      <DataTable
        testId="stockouts-table"
        head={["Article", "Dépôt", "Depuis", "Retour prévu", "État"]}
        count={rows.length}
        empty="Aucune rupture."
      >
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="font-medium">
              {row.ingredient.name}
              {row.notes ? (
                <div className="text-xs font-normal text-muted-foreground">
                  {row.notes}
                </div>
              ) : null}
            </TableCell>
            <TableCell>{row.depot?.name ?? "Tous"}</TableCell>
            <TableCell>
              {formatDateFr(row.startDate)}
              <div className="text-xs text-muted-foreground">
                {daysBetweenIso(row.startDate, row.resolvedDate ?? today)} jour(s)
              </div>
            </TableCell>
            <TableCell>{formatDateFr(row.expectedDate)}</TableCell>
            <TableCell>
              {row.resolvedDate ? (
                <Badge variant="success">
                  Résolue le {formatDateFr(row.resolvedDate)}
                </Badge>
              ) : canWrite ? (
                <ActionForm
                  action={resolveStockoutAction}
                  hidden={{ stockoutId: row.id }}
                  submitLabel="Résolue"
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="date"
                    name="resolvedDate"
                    required
                    defaultValue={today}
                    aria-label="Date de retour"
                    className={`${selectClassName} w-40`}
                  />
                </ActionForm>
              ) : (
                <Badge variant="destructive">En cours</Badge>
              )}
            </TableCell>
          </TableRow>
        ))}
      </DataTable>
    </div>
  );
}
