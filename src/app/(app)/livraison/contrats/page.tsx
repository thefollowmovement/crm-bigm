import type { Metadata } from "next";
import { Paperclip, Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { FormDialog } from "@/components/form-dialog";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr } from "@/lib/dates";
import { AGREEMENT_STATUS_LABELS, PLATFORM_LABELS } from "@/lib/labels";
import { listAgreements } from "@/services/delivery.service";

import { saveAgreementAction } from "../actions";
import { DataTable } from "../../appro/ui";

export const metadata: Metadata = { title: "Contrats plateformes" };

const PLATFORMS = {
  UBER_EATS: "Uber Eats",
  DELIVEROO: "Deliveroo",
  APPLI_BIG_M: "Appli Big M",
};

type Agreement = Awaited<ReturnType<typeof listAgreements>>[number];

function AgreementFields({ row }: { row?: Agreement }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <SelectField
          label="Plateforme"
          name="platform"
          options={PLATFORMS}
          defaultValue={row?.platform}
        />
        <SelectField
          label="Statut"
          name="status"
          options={AGREEMENT_STATUS_LABELS}
          defaultValue={row?.status}
        />
        <Field
          label="Commission (%)"
          name="commissionPct"
          inputMode="decimal"
          defaultValue={row?.commissionPct?.replace(".", ",") ?? ""}
        />
        <Field label="Bonus" name="bonus" defaultValue={row?.bonus ?? ""} />
        <Field label="Début" name="startDate" type="date" defaultValue={row?.startDate ?? ""} />
        <Field label="Fin" name="endDate" type="date" defaultValue={row?.endDate ?? ""} />
      </div>
      <TextareaField
        label="Conditions"
        name="conditions"
        defaultValue={row?.conditions ?? ""}
      />
      <Field label="Ajouter un document (PDF)" name="file" type="file" />
    </>
  );
}

export default async function AgreementsPage() {
  const user = await requireUser();
  if (!can(user, "delivery:read")) return <AccessDenied />;

  const rows = await listAgreements(user);
  const canWrite = can(user, "delivery:write");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contrats plateformes"
        description="Commissions, conditions et bonus négociés."
      >
        {canWrite ? (
          <FormDialog
            action={saveAgreementAction}
            trigger={
              <>
                <Plus /> Nouveau contrat
              </>
            }
            title="Nouveau contrat"
            testId="new-agreement-button"
          >
            <AgreementFields />
          </FormDialog>
        ) : null}
      </PageHeader>

      <DataTable
        testId="agreements-table"
        head={["Plateforme", "Commission", "Bonus & conditions", "Période", "Statut", ""]}
        count={rows.length}
        empty="Aucun contrat."
      >
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="font-medium">
              {PLATFORM_LABELS[row.platform]}
            </TableCell>
            <TableCell className="tabular-nums">
              {row.commissionPct ? `${row.commissionPct.replace(".", ",")} %` : "—"}
            </TableCell>
            <TableCell className="text-sm">
              {row.bonus ? <div>{row.bonus}</div> : null}
              {row.conditions ? (
                <div className="whitespace-pre-line text-muted-foreground">
                  {row.conditions}
                </div>
              ) : null}
              {row.attachments.map((file) => (
                <a
                  key={file.id}
                  href={`/api/files/${file.id}`}
                  className="flex items-center gap-1 underline"
                >
                  <Paperclip className="h-3 w-3" />
                  {file.title ?? file.originalName}
                </a>
              ))}
            </TableCell>
            <TableCell className="text-sm">
              {formatDateFr(row.startDate)} → {formatDateFr(row.endDate)}
            </TableCell>
            <TableCell>
              <Badge variant={row.status === "ACTIF" ? "success" : "secondary"}>
                {AGREEMENT_STATUS_LABELS[row.status]}
              </Badge>
            </TableCell>
            <TableCell className="text-right">
              {canWrite ? (
                <FormDialog
                  action={saveAgreementAction}
                  trigger="Modifier"
                  title={PLATFORM_LABELS[row.platform]}
                  hidden={{ agreementId: row.id }}
                  variant="outline"
                  size="sm"
                >
                  <AgreementFields row={row} />
                </FormDialog>
              ) : null}
            </TableCell>
          </TableRow>
        ))}
      </DataTable>
    </div>
  );
}
