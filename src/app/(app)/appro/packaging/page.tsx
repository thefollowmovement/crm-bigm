import type { Metadata } from "next";
import { Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { FormDialog } from "@/components/form-dialog";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr } from "@/lib/dates";
import { PACKAGING_STATUS_LABELS } from "@/lib/labels";
import { listPackaging } from "@/services/supply.service";

import { createPackagingAction, updatePackagingAction } from "../actions";
import { DataTable } from "../ui";

export const metadata: Metadata = { title: "Évolution du packaging" };

export default async function PackagingPage() {
  const user = await requireUser();
  if (!can(user, "supply:read")) return <AccessDenied />;

  const rows = await listPackaging(user);
  const canWrite = can(user, "supply:write");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Évolution du packaging"
        description="Sacs kraft, feuilles cheese, sac R8 menu kids… de l'idée au déploiement."
      >
        {canWrite ? (
          <FormDialog
            action={createPackagingAction}
            trigger={
              <>
                <Plus /> Nouvelle évolution
              </>
            }
            title="Évolution du packaging"
            testId="new-packaging-button"
            submitLabel="Ajouter"
          >
            <Field label="Titre" name="title" required placeholder="Sacs kraft agrandis" />
            <Field label="Échéance visée" name="targetDate" type="date" />
            <TextareaField label="Détail" name="notes" />
          </FormDialog>
        ) : null}
      </PageHeader>

      <DataTable
        testId="packaging-table"
        head={["Évolution", "Échéance", "Avancement", ""]}
        count={rows.length}
        empty="Aucune évolution suivie."
      >
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="font-medium">
              {row.title}
              {row.notes ? (
                <div className="text-xs font-normal text-muted-foreground">
                  {row.notes}
                </div>
              ) : null}
            </TableCell>
            <TableCell>{formatDateFr(row.targetDate)}</TableCell>
            <TableCell>
              <Badge variant={row.status === "DEPLOYE" ? "success" : "secondary"}>
                {PACKAGING_STATUS_LABELS[row.status]}
              </Badge>
            </TableCell>
            <TableCell className="text-right">
              {canWrite ? (
                <FormDialog
                  action={updatePackagingAction}
                  trigger="Modifier"
                  title={row.title}
                  hidden={{ packagingId: row.id }}
                  variant="outline"
                  size="sm"
                >
                  <SelectField
                    label="Avancement"
                    name="status"
                    options={PACKAGING_STATUS_LABELS}
                    defaultValue={row.status}
                  />
                  <Field
                    label="Échéance visée"
                    name="targetDate"
                    type="date"
                    defaultValue={row.targetDate ?? ""}
                  />
                  <TextareaField label="Détail" name="notes" defaultValue={row.notes ?? ""} />
                </FormDialog>
              ) : null}
            </TableCell>
          </TableRow>
        ))}
      </DataTable>
    </div>
  );
}
