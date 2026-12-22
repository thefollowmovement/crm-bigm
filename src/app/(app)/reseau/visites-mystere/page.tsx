import type { Metadata } from "next";
import { Paperclip, Plus, Trash2 } from "lucide-react";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import {
  listMysteryVisits,
  mysteryScoreMin,
} from "@/services/network-quality.service";
import { listStores } from "@/services/stores.service";
import { AccessDenied } from "@/components/access-denied";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { ActionButton, FormDialog } from "@/components/form-dialog";
import { InfoHint } from "@/components/info-hint";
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

import {
  createMysteryVisitAction,
  deleteMysteryVisitAction,
} from "../actions";

export const metadata: Metadata = { title: "Visites mystère" };

export default async function MysteryVisitsPage() {
  const user = await requireUser();
  if (!can(user, "network:read")) return <AccessDenied />;
  const canWrite = can(user, "network:write");
  const [rows, stores] = await Promise.all([
    listMysteryVisits(user),
    canWrite ? listStores(user) : Promise.resolve([]),
  ]);
  const min = mysteryScoreMin();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Visites mystère Qualimetrie"
        description={
          <>
            Notes sur 100 des visites mystère, boutique par boutique.
            <InfoHint
              text={`Une boutique dont la dernière note est sous ${min}/100 passe en « franchisé en alerte » (réglage MYSTERY_SCORE_MIN).`}
            />
          </>
        }
      >
        {canWrite ? (
          <FormDialog
            action={createMysteryVisitAction}
            title="Nouvelle visite mystère"
            testId="new-mystery-visit"
            trigger={
              <>
                <Plus /> Saisir une visite
              </>
            }
          >
            <SelectField
              label="Boutique"
              name="storeId"
              required
              placeholder="Choisir…"
              options={stores.map((s) => ({
                value: s.id,
                label: `${s.code} — ${s.name}`,
              }))}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Date de la visite"
                name="visitDate"
                type="date"
                required
                defaultValue={todayParis()}
              />
              <Field label="Note /100" name="score" inputMode="decimal" required />
            </div>
            <TextareaField label="Commentaire" name="comment" />
            <Field label="Rapport (facultatif)" name="file" type="file" />
          </FormDialog>
        ) : null}
      </PageHeader>

      <div className="rounded-xl border bg-card">
        <Table data-testid="mystery-table">
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Boutique</TableHead>
              <TableHead>Prestataire</TableHead>
              <TableHead className="text-right">Note</TableHead>
              <TableHead>Commentaire</TableHead>
              <TableHead>Rapport</TableHead>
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
                  Aucune visite mystère.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{formatDateFr(row.visitDate)}</TableCell>
                  <TableCell className="font-medium">
                    {row.store.code} — {row.store.name}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.provider}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge
                      variant={Number(row.score) < min ? "destructive" : "success"}
                    >
                      {Number(row.score)}/100
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-xs text-muted-foreground">
                    {row.comment ?? "—"}
                  </TableCell>
                  <TableCell>
                    {row.attachments.map((a) => (
                      <a
                        key={a.id}
                        href={`/api/files/${a.id}`}
                        className="inline-flex items-center gap-1 text-sm underline-offset-2 hover:underline"
                      >
                        <Paperclip className="h-3.5 w-3.5" /> {a.originalName}
                      </a>
                    ))}
                  </TableCell>
                  {canWrite ? (
                    <TableCell className="text-right">
                      <ActionButton
                        action={deleteMysteryVisitAction}
                        hidden={{ id: row.id }}
                        variant="ghost"
                        ariaLabel="Supprimer la visite"
                      >
                        <Trash2 />
                      </ActionButton>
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
