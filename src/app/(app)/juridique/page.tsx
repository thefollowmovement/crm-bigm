import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { formatEUR } from "@/lib/money";
import {
  LEGAL_CASE_STATUS_LABELS,
  LEGAL_CASE_TYPE_LABELS,
} from "@/lib/labels";
import {
  legalReference,
  listLegalCases,
  type LegalCaseType,
} from "@/services/legal.service";
import { listStores } from "@/services/stores.service";
import { AccessDenied } from "@/components/access-denied";
import { Field, SelectField } from "@/components/form-fields";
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

import { createLegalCaseAction } from "./actions";
import { LegalCaseFields } from "./fields";

export const metadata: Metadata = { title: "Juridique" };

const TABS = [
  { key: "ouverts", label: "Dossiers ouverts", href: "/juridique?vue=ouverts" },
  {
    key: "MISE_EN_DEMEURE",
    label: "Mises en demeure",
    href: "/juridique?type=MISE_EN_DEMEURE",
  },
  {
    key: "PROCEDURE_COLLECTIVE",
    label: "Procédures collectives",
    href: "/juridique?type=PROCEDURE_COLLECTIVE",
  },
  {
    key: "ACCORD_TRANSACTIONNEL",
    label: "Accords transactionnels",
    href: "/juridique?type=ACCORD_TRANSACTIONNEL",
  },
  { key: "tous", label: "Tous", href: "/juridique" },
];

export default async function JuridiquePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; vue?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "legal:read")) return <AccessDenied />;
  const params = await searchParams;

  const type =
    params.type && params.type in LEGAL_CASE_TYPE_LABELS
      ? (params.type as LegalCaseType)
      : undefined;
  const openOnly = params.vue === "ouverts";
  const active = type ?? (openOnly ? "ouverts" : "tous");

  const canWrite = can(user, "legal:write");
  const [rows, stores] = await Promise.all([
    listLegalCases(user, { type, openOnly }),
    canWrite ? listStores(user) : Promise.resolve([]),
  ]);
  const today = todayParis();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Juridique"
        description="Mises en demeure, procédures collectives, accords transactionnels et dossiers en cours."
      >
        {canWrite ? (
          <FormDialog
            action={createLegalCaseAction}
            title="Nouveau dossier juridique"
            description="Un accord transactionnel doit ensuite être validé par la direction."
            testId="new-legal-case"
            submitLabel="Créer le dossier"
            trigger={
              <>
                <Plus /> Nouveau dossier
              </>
            }
          >
            <SelectField
              label="Type de dossier"
              name="type"
              defaultValue={type ?? "MISE_EN_DEMEURE"}
              options={LEGAL_CASE_TYPE_LABELS}
            />
            <Field
              label="Ouvert le"
              name="openedOn"
              type="date"
              required
              defaultValue={today}
            />
            <LegalCaseFields stores={stores} />
          </FormDialog>
        ) : null}
      </PageHeader>

      <ViewTabs tabs={TABS} active={active} />

      <div className="rounded-xl border bg-card">
        <Table data-testid="legal-table">
          <TableHeader>
            <TableRow>
              <TableHead>Référence</TableHead>
              <TableHead>Objet</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Boutique / tiers</TableHead>
              <TableHead className="text-right">Montant</TableHead>
              <TableHead>Échéance</TableHead>
              <TableHead>Statut</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucun dossier.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => {
                const late =
                  row.status !== "CLOS" &&
                  row.dueDate !== null &&
                  row.dueDate < today;
                return (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-sm">
                      <Link
                        href={`/juridique/${row.id}`}
                        className="underline-offset-2 hover:underline"
                      >
                        {legalReference(row.number)}
                      </Link>
                    </TableCell>
                    <TableCell className="font-medium">{row.title}</TableCell>
                    <TableCell>{LEGAL_CASE_TYPE_LABELS[row.type]}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {[
                        row.store ? `${row.store.code} — ${row.store.name}` : null,
                        row.counterparty,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.amount ? formatEUR(row.amount) : "—"}
                    </TableCell>
                    <TableCell className={late ? "text-destructive" : ""}>
                      {formatDateFr(row.dueDate)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          row.status === "A_VALIDER"
                            ? "warning"
                            : row.status === "CLOS"
                              ? "outline"
                              : "secondary"
                        }
                      >
                        {LEGAL_CASE_STATUS_LABELS[row.status]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
