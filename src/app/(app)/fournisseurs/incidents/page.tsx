import type { Metadata } from "next";
import { Paperclip, Plus } from "lucide-react";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import {
  INCIDENT_CATEGORY_LABELS,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_STATUS_LABELS,
} from "@/lib/labels";
import { listIncidents, listSupplierNames } from "@/services/suppliers.service";
import { listStores } from "@/services/stores.service";
import { AccessDenied } from "@/components/access-denied";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { FormDialog } from "@/components/form-dialog";
import { PageHeader, ViewTabs } from "@/components/view-tabs";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { createIncidentAction, updateIncidentAction } from "../actions";

export const metadata: Metadata = { title: "Incidents fournisseurs" };

export default async function IncidentsPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "supplier:read")) return <AccessDenied />;
  const openOnly = (await searchParams).vue === "ouverts";
  const canWrite = can(user, "supplier:write");
  const [rows, suppliers, stores] = await Promise.all([
    listIncidents(user, { openOnly }),
    canWrite ? listSupplierNames(user) : Promise.resolve([]),
    canWrite ? listStores(user) : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Incidents fournisseurs"
        description="Qualité, livraison, ruptures et écarts de prix signalés sur le réseau."
      >
        {canWrite ? (
          <FormDialog
            action={createIncidentAction}
            title="Déclarer un incident"
            testId="new-incident"
            submitLabel="Déclarer"
            trigger={
              <>
                <Plus /> Déclarer un incident
              </>
            }
          >
            <Field
              label="Fournisseur"
              name="supplierName"
              required
              list="supplier-names"
            />
            <datalist id="supplier-names">
              {suppliers.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label="Nature"
                name="category"
                options={INCIDENT_CATEGORY_LABELS}
              />
              <SelectField
                label="Gravité"
                name="severity"
                options={INCIDENT_SEVERITY_LABELS}
              />
              <SelectField
                label="Boutique"
                name="storeId"
                placeholder="Réseau / dépôt"
                options={stores.map((s) => ({
                  value: s.id,
                  label: `${s.code} — ${s.name}`,
                }))}
              />
              <Field
                label="Survenu le"
                name="occurredOn"
                type="date"
                required
                defaultValue={todayParis()}
              />
            </div>
            <TextareaField label="Description" name="description" required />
            <Field label="Pièce jointe (facultative)" name="file" type="file" />
          </FormDialog>
        ) : null}
      </PageHeader>

      <ViewTabs
        active={openOnly ? "ouverts" : "tous"}
        tabs={[
          { key: "tous", label: "Tous", href: "/fournisseurs/incidents" },
          {
            key: "ouverts",
            label: "Non résolus",
            href: "/fournisseurs/incidents?vue=ouverts",
          },
        ]}
      />

      <div className="rounded-xl border bg-card">
        <Table data-testid="incidents-table">
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Fournisseur</TableHead>
              <TableHead>Nature</TableHead>
              <TableHead>Gravité</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Statut</TableHead>
              {canWrite ? <TableHead /> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canWrite ? 7 : 6}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucun incident.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{formatDateFr(row.occurredOn)}</TableCell>
                  <TableCell className="font-medium">
                    {row.supplierName}
                    {row.store ? (
                      <div className="text-xs font-normal text-muted-foreground">
                        {row.store.code} — {row.store.name}
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell>{INCIDENT_CATEGORY_LABELS[row.category]}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.severity === "CRITIQUE"
                          ? "destructive"
                          : row.severity === "MAJEURE"
                            ? "warning"
                            : "secondary"
                      }
                    >
                      {INCIDENT_SEVERITY_LABELS[row.severity]}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-sm">
                    <div className="whitespace-pre-wrap">{row.description}</div>
                    {row.resolution ? (
                      <div className="mt-1 text-xs text-muted-foreground">
                        Résolution : {row.resolution}
                      </div>
                    ) : null}
                    {row.attachments.map((a) => (
                      <a
                        key={a.id}
                        href={`/api/files/${a.id}`}
                        className="mt-1 inline-flex items-center gap-1 text-xs underline-offset-2 hover:underline"
                      >
                        <Paperclip className="h-3 w-3" /> {a.originalName}
                      </a>
                    ))}
                  </TableCell>
                  <TableCell>
                    <Badge variant={row.status === "RESOLU" ? "success" : "secondary"}>
                      {INCIDENT_STATUS_LABELS[row.status]}
                    </Badge>
                  </TableCell>
                  {canWrite ? (
                    <TableCell className="text-right">
                      <FormDialog
                        action={updateIncidentAction}
                        title="Suivi de l'incident"
                        hidden={{ incidentId: row.id }}
                        variant="outline"
                        size="sm"
                        trigger="Suivre"
                      >
                        <SelectField
                          label="Statut"
                          name="status"
                          defaultValue={row.status}
                          options={INCIDENT_STATUS_LABELS}
                        />
                        <TextareaField
                          label="Résolution"
                          name="resolution"
                          defaultValue={row.resolution ?? ""}
                        />
                      </FormDialog>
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
