import type { Metadata } from "next";
import { Plus } from "lucide-react";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr } from "@/lib/dates";
import { REVIEW_STATUS_LABELS } from "@/lib/labels";
import { listDelistings, listSupplierNames } from "@/services/suppliers.service";
import { AccessDenied } from "@/components/access-denied";
import { Field, TextareaField } from "@/components/form-fields";
import { ActionButton, FormDialog } from "@/components/form-dialog";
import { PageHeader } from "@/components/view-tabs";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { createDelistingAction, decideDelistingAction } from "../actions";

export const metadata: Metadata = { title: "Déréférencements" };

export default async function DelistingsPage() {
  const user = await requireUser();
  if (!can(user, "supplier:read")) return <AccessDenied />;
  const canWrite = can(user, "supplier:write");
  const canDecide = can(user, "direction:cockpit");
  const [rows, suppliers] = await Promise.all([
    listDelistings(user),
    canWrite ? listSupplierNames(user) : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Déréférencements"
        description="Fournisseurs ou produits à sortir du référentiel, après validation de la direction."
      >
        {canWrite ? (
          <FormDialog
            action={createDelistingAction}
            title="Proposer un déréférencement"
            testId="new-delisting"
            submitLabel="Transmettre à la direction"
            trigger={
              <>
                <Plus /> Proposer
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
            <Field label="Produit (vide = tout le fournisseur)" name="productName" />
            <TextareaField label="Motif" name="reason" required />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Remplacement prévu" name="replacement" />
              <Field label="Date d'effet" name="effectiveOn" type="date" />
            </div>
          </FormDialog>
        ) : null}
      </PageHeader>

      <div className="rounded-xl border bg-card">
        <Table data-testid="delistings-table">
          <TableHeader>
            <TableRow>
              <TableHead>Fournisseur / produit</TableHead>
              <TableHead>Motif</TableHead>
              <TableHead>Remplacement</TableHead>
              <TableHead>Effet</TableHead>
              <TableHead>Statut</TableHead>
              {canDecide ? <TableHead /> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canDecide ? 6 : 5}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucun déréférencement.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">
                    {row.supplierName}
                    <div className="text-xs font-normal text-muted-foreground">
                      {row.productName ?? "Tout le fournisseur"}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-sm whitespace-pre-wrap">
                    {row.reason}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.replacement ?? "—"}
                  </TableCell>
                  <TableCell>{formatDateFr(row.effectiveOn)}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.status === "VALIDE"
                          ? "success"
                          : row.status === "REFUSE"
                            ? "outline"
                            : "warning"
                      }
                    >
                      {REVIEW_STATUS_LABELS[row.status]}
                    </Badge>
                  </TableCell>
                  {canDecide ? (
                    <TableCell className="text-right">
                      {row.status === "A_VALIDER" ? (
                        <div className="flex justify-end gap-2">
                          <ActionButton
                            action={decideDelistingAction}
                            hidden={{ id: row.id, decision: "VALIDER" }}
                            variant="default"
                          >
                            Valider
                          </ActionButton>
                          <ActionButton
                            action={decideDelistingAction}
                            hidden={{ id: row.id, decision: "REFUSER" }}
                          >
                            Refuser
                          </ActionButton>
                        </div>
                      ) : null}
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
