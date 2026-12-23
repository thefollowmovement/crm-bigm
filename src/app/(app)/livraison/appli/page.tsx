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
import { formatDateFr } from "@/lib/dates";
import {
  APP_REQUEST_PRIORITY_LABELS,
  APP_REQUEST_STATUS_LABELS,
  APP_REQUEST_TYPE_LABELS,
} from "@/lib/labels";
import { listAppRequests } from "@/services/delivery.service";

import { createAppRequestAction, setAppRequestStatusAction } from "../actions";
import { DataTable } from "../../appro/ui";

export const metadata: Metadata = { title: "Appli Big M" };

export default async function AppRequestsPage() {
  const user = await requireUser();
  if (!can(user, "delivery:read")) return <AccessDenied />;

  const rows = await listAppRequests(user);
  const canWrite = can(user, "delivery:write");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Appli Big M"
        description="Bugs et évolutions suivis avec le prestataire de l'application."
      >
        {canWrite ? (
          <FormDialog
            action={createAppRequestAction}
            trigger={
              <>
                <Plus /> Nouvelle demande
              </>
            }
            title="Demande au prestataire"
            testId="new-app-request-button"
          >
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Type" name="type" options={APP_REQUEST_TYPE_LABELS} />
              <SelectField
                label="Priorité"
                name="priority"
                options={APP_REQUEST_PRIORITY_LABELS}
                defaultValue="NORMALE"
              />
            </div>
            <Field label="Titre" name="title" required />
            <TextareaField label="Description" name="description" rows={4} />
          </FormDialog>
        ) : null}
      </PageHeader>

      <DataTable
        testId="app-requests-table"
        head={["Demande", "Priorité", "Transmise", "Livrée", "Statut"]}
        count={rows.length}
        empty="Aucune demande."
      >
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>
              <div className="font-medium">
                <Badge
                  variant={row.type === "BUG" ? "destructive" : "info"}
                  className="mr-2"
                >
                  {APP_REQUEST_TYPE_LABELS[row.type]}
                </Badge>
                {row.title}
              </div>
              {row.description ? (
                <div className="whitespace-pre-line text-sm text-muted-foreground">
                  {row.description}
                </div>
              ) : null}
            </TableCell>
            <TableCell>{APP_REQUEST_PRIORITY_LABELS[row.priority]}</TableCell>
            <TableCell>{formatDateFr(row.sentDate)}</TableCell>
            <TableCell>{formatDateFr(row.deliveredDate)}</TableCell>
            <TableCell>
              {canWrite ? (
                <ActionForm
                  key={row.status}
                  action={setAppRequestStatusAction}
                  hidden={{ requestId: row.id }}
                  submitLabel="OK"
                  className="flex items-center gap-1.5"
                >
                  <select
                    name="status"
                    defaultValue={row.status}
                    aria-label="Statut de la demande"
                    className={`${selectClassName} w-48`}
                  >
                    {Object.entries(APP_REQUEST_STATUS_LABELS).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </ActionForm>
              ) : (
                APP_REQUEST_STATUS_LABELS[row.status]
              )}
            </TableCell>
          </TableRow>
        ))}
      </DataTable>
    </div>
  );
}
