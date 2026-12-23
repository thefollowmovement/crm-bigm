import type { Metadata } from "next";
import { Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { ActionButton, FormDialog } from "@/components/form-dialog";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { PLATFORM_INCIDENT_TYPE_LABELS, PLATFORM_LABELS } from "@/lib/labels";
import { formatEUR } from "@/lib/money";
import {
  listDeliveryStores,
  listPlatformIncidents,
} from "@/services/delivery.service";

import {
  createPlatformIncidentAction,
  resolvePlatformIncidentAction,
} from "../actions";
import { DataTable } from "../../appro/ui";

export const metadata: Metadata = { title: "Incidents plateformes" };

export default async function PlatformIncidentsPage() {
  const user = await requireUser();
  if (!can(user, "delivery:read")) return <AccessDenied />;

  const [rows, stores] = await Promise.all([
    listPlatformIncidents(user),
    listDeliveryStores(user),
  ]);
  const canWrite = can(user, "delivery:write");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Incidents plateformes"
        description="Restaurant fermé, mauvaises notes, réclamations, remboursements."
      >
        {canWrite ? (
          <FormDialog
            action={createPlatformIncidentAction}
            trigger={
              <>
                <Plus /> Nouvel incident
              </>
            }
            title="Nouvel incident"
            testId="new-platform-incident-button"
          >
            <SelectField
              label="Restaurant"
              name="storeId"
              options={stores.map((s) => ({ value: s.id, label: s.name }))}
              placeholder="Choisir…"
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Plateforme"
                name="platform"
                options={{
                  UBER_EATS: "Uber Eats",
                  DELIVEROO: "Deliveroo",
                  APPLI_BIG_M: "Appli Big M",
                }}
              />
              <SelectField label="Type" name="type" options={PLATFORM_INCIDENT_TYPE_LABELS} />
              <Field label="Date" name="date" type="date" required defaultValue={todayParis()} />
              <Field label="Remboursement (€)" name="refundAmount" inputMode="decimal" />
            </div>
            <TextareaField label="Description" name="description" required />
          </FormDialog>
        ) : null}
      </PageHeader>

      <DataTable
        testId="platform-incidents-table"
        head={["Date", "Restaurant", "Incident", "Remboursement", "État"]}
        count={rows.length}
        empty="Aucun incident."
      >
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>{formatDateFr(row.date)}</TableCell>
            <TableCell className="font-medium">
              {row.store.name}
              <div className="text-xs font-normal text-muted-foreground">
                {PLATFORM_LABELS[row.platform]}
              </div>
            </TableCell>
            <TableCell className="text-sm">
              <div className="font-medium">{PLATFORM_INCIDENT_TYPE_LABELS[row.type]}</div>
              {row.description}
              {row.resolution ? (
                <div className="text-muted-foreground">→ {row.resolution}</div>
              ) : null}
            </TableCell>
            <TableCell className="tabular-nums">
              {row.refundAmount ? formatEUR(row.refundAmount) : "—"}
            </TableCell>
            <TableCell>
              {row.status === "RESOLU" ? (
                <Badge variant="success">Résolu</Badge>
              ) : canWrite ? (
                <ActionButton
                  action={resolvePlatformIncidentAction}
                  hidden={{ incidentId: row.id }}
                  comment="Résolution"
                >
                  Clore
                </ActionButton>
              ) : (
                <Badge variant="destructive">Ouvert</Badge>
              )}
            </TableCell>
          </TableRow>
        ))}
      </DataTable>
    </div>
  );
}
