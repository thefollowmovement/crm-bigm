import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { FormDialog } from "@/components/form-dialog";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader, ViewTabs } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { OPERATION_CHANNEL_LABELS, OPERATION_KIND_LABELS } from "@/lib/labels";
import { OPERATION_STATUS_LABELS, operationStatus } from "@/lib/operations";
import {
  listOperationProducts,
  listOperations,
  type OperationKind,
} from "@/services/operations.service";

import { createOperationAction } from "./actions";

export const metadata: Metadata = { title: "Promotions & lancements" };

// Canaux cochés par défaut selon la tâche du référentiel.
const DEFAULT_CHANNELS: Record<OperationKind, string[]> = {
  PROMOTION: ["SUR_PLACE", "PLATEFORME"],
  STRATEGIE: ["SUR_PLACE"],
  NOUVEAU_PRODUIT: ["BORNE"],
};

export default async function OperationsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "operation:read")) return <AccessDenied />;

  const { type } = await searchParams;
  const kind: OperationKind =
    type && Object.hasOwn(OPERATION_KIND_LABELS, type)
      ? (type as OperationKind)
      : "PROMOTION";
  const canWrite = can(user, "operation:write");
  const [rows, products] = await Promise.all([
    listOperations(user, kind),
    canWrite ? listOperationProducts(user) : Promise.resolve([]),
  ]);
  const today = todayParis();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Promotions & lancements"
        description="Produits promotionnels, stratégies et mise en place des nouveaux produits."
      >
        {canWrite ? (
          <FormDialog
            key={kind}
            action={createOperationAction}
            trigger={
              <>
                <Plus /> Nouvelle opération
              </>
            }
            title={OPERATION_KIND_LABELS[kind]}
            hidden={{ kind }}
            testId="new-operation-button"
            submitLabel="Créer l'opération"
          >
            <Field label="Titre" name="title" required />
            {products.length > 0 ? (
              <SelectField
                label="Produit du référentiel"
                name="productId"
                options={products.map((p) => ({ value: p.id, label: p.name }))}
                placeholder="—"
              />
            ) : null}
            <Field label="Prix promotionnel (€)" name="promoPrice" inputMode="decimal" />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Début" name="startDate" type="date" required defaultValue={today} />
              <Field label="Fin" name="endDate" type="date" />
            </div>
            <TextareaField
              label={kind === "STRATEGIE" ? "Objectif à atteindre" : "Objectif"}
              name="objective"
              required={kind === "STRATEGIE"}
            />
            <TextareaField label="Description" name="description" />
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Mise en place</legend>
              {Object.entries(OPERATION_CHANNEL_LABELS).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="channels"
                    value={value}
                    defaultChecked={DEFAULT_CHANNELS[kind].includes(value)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <SelectField
              label="Bornes concernées"
              name="borneScope"
              options={{
                TOUTES: "Toutes les boutiques ouvertes",
                SUCCURSALES: "Succursales ouvertes",
              }}
            />
          </FormDialog>
        ) : null}
      </PageHeader>

      <ViewTabs
        active={kind}
        tabs={Object.entries(OPERATION_KIND_LABELS).map(([key, label]) => ({
          key,
          label,
          href: `/operations?type=${key}`,
        }))}
      />

      <div className="rounded-xl border bg-card">
        <Table data-testid="operations-table">
          <TableHeader>
            <TableRow>
              <TableHead>Opération</TableHead>
              <TableHead>Produit</TableHead>
              <TableHead>Période</TableHead>
              <TableHead>Mise en place</TableHead>
              <TableHead>État</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  Aucune opération.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((op) => {
                const status = operationStatus(op, today);
                return (
                  <TableRow key={op.id}>
                    <TableCell>
                      <Link
                        href={`/operations/${op.id}`}
                        className="font-medium underline-offset-2 hover:underline"
                      >
                        {op.title}
                      </Link>
                    </TableCell>
                    <TableCell>{op.product?.name ?? "—"}</TableCell>
                    <TableCell>
                      {formatDateFr(op.startDate)}
                      {op.endDate ? ` → ${formatDateFr(op.endDate)}` : ""}
                    </TableCell>
                    <TableCell>
                      {op.items.filter((i) => i.done).length}/{op.items.length}
                    </TableCell>
                    <TableCell>
                      <Badge variant={status === "EN_COURS" ? "success" : "secondary"}>
                        {OPERATION_STATUS_LABELS[status]}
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
