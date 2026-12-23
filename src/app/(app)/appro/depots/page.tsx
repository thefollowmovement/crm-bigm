import type { Metadata } from "next";
import { MessageCircle, Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { FormDialog } from "@/components/form-dialog";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { whatsappLink } from "@/lib/supply";
import { listFollowUps, listSupplyDepots } from "@/services/supply.service";

import {
  createDepotAction,
  createFollowUpAction,
  updateDepotContactAction,
} from "../actions";
import { DataTable } from "../ui";

export const metadata: Metadata = { title: "Contacts des dépôts DPS" };

export default async function DepotsPage() {
  const user = await requireUser();
  if (!can(user, "supply:read")) return <AccessDenied />;

  const [depots, exchanges] = await Promise.all([
    listSupplyDepots(user),
    listFollowUps(user, "ECHANGE_DEPOT"),
  ]);
  const canWrite = can(user, "supply:write");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contacts des dépôts DPS"
        description="Contacter un dépôt sur WhatsApp et garder la trace des échanges."
      >
        {can(user, "purchase:write") ? (
          <FormDialog
            action={createDepotAction}
            trigger={
              <>
                <Plus /> Nouveau dépôt
              </>
            }
            title="Nouveau dépôt"
            testId="new-depot-button"
            submitLabel="Créer le dépôt"
          >
            <Field label="Code" name="code" required placeholder="DPS-LYON" />
            <Field label="Nom" name="name" required />
            <Field label="Ville" name="city" />
          </FormDialog>
        ) : null}
      </PageHeader>

      <DataTable
        testId="depots-table"
        head={["Dépôt", "Contact", "Téléphone", ""]}
        count={depots.length}
        empty="Aucun dépôt."
      >
        {depots.map((depot) => {
          const link = whatsappLink(depot.contactPhone, "Bonjour, ");
          return (
            <TableRow key={depot.id}>
              <TableCell className="font-medium">
                {depot.name}
                {depot.isCentral ? (
                  <Badge variant="info" className="ml-2">
                    Centrale
                  </Badge>
                ) : null}
                <div className="text-xs font-normal text-muted-foreground">
                  {depot.code}
                </div>
              </TableCell>
              <TableCell>{depot.contactName ?? "—"}</TableCell>
              <TableCell>{depot.contactPhone ?? "—"}</TableCell>
              <TableCell>
                <div className="flex flex-wrap justify-end gap-1.5">
                  {link ? (
                    <Button asChild variant="outline" size="sm">
                      <a href={link} target="_blank" rel="noreferrer">
                        <MessageCircle /> WhatsApp
                      </a>
                    </Button>
                  ) : null}
                  {canWrite ? (
                    <FormDialog
                      action={updateDepotContactAction}
                      trigger="Contact"
                      title={depot.name}
                      hidden={{ depotId: depot.id }}
                      variant="outline"
                      size="sm"
                    >
                      <Field
                        label="Nom du contact"
                        name="contactName"
                        defaultValue={depot.contactName ?? ""}
                      />
                      <Field
                        label="Téléphone (WhatsApp)"
                        name="contactPhone"
                        type="tel"
                        defaultValue={depot.contactPhone ?? ""}
                      />
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          name="isCentral"
                          defaultChecked={depot.isCentral}
                        />
                        C&apos;est la centrale DPS
                      </label>
                    </FormDialog>
                  ) : null}
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </DataTable>

      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Derniers échanges</h2>
        {canWrite ? (
          <FormDialog
            action={createFollowUpAction}
            trigger={
              <>
                <Plus /> Noter un échange
              </>
            }
            title="Échange avec un dépôt"
            hidden={{ type: "ECHANGE_DEPOT" }}
            variant="outline"
          >
            <SelectField
              label="Dépôt"
              name="depotId"
              options={depots.map((d) => ({ value: d.id, label: d.name }))}
              placeholder="—"
            />
            <Field label="Date" name="date" type="date" required defaultValue={todayParis()} />
            <Field label="Objet" name="title" required />
            <TextareaField label="Détail" name="notes" />
          </FormDialog>
        ) : null}
      </div>
      <DataTable
        testId="exchanges-table"
        head={["Date", "Dépôt", "Objet"]}
        count={exchanges.length}
        empty="Aucun échange noté."
      >
        {exchanges.map((item) => (
          <TableRow key={item.id}>
            <TableCell>{formatDateFr(item.date)}</TableCell>
            <TableCell>{item.depot?.name ?? "—"}</TableCell>
            <TableCell>
              {item.title}
              {item.notes ? (
                <div className="text-xs text-muted-foreground">{item.notes}</div>
              ) : null}
            </TableCell>
          </TableRow>
        ))}
      </DataTable>
    </div>
  );
}
