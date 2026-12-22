import type { Metadata } from "next";
import { Plus, Trash2 } from "lucide-react";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { RATING_SOURCE_LABELS } from "@/lib/labels";
import {
  averageRating,
  customerRatingMin,
  latestRatings,
  listCustomerRatings,
} from "@/services/network-quality.service";
import { listStores } from "@/services/stores.service";
import { AccessDenied } from "@/components/access-denied";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { ActionButton, FormDialog } from "@/components/form-dialog";
import { InfoHint } from "@/components/info-hint";
import { PageHeader } from "@/components/view-tabs";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  createCustomerRatingAction,
  deleteCustomerRatingAction,
} from "../actions";

export const metadata: Metadata = { title: "Notes clients" };

const comma = (value: string) => value.replace(".", ",");

export default async function CustomerRatingsPage() {
  const user = await requireUser();
  if (!can(user, "network:read")) return <AccessDenied />;
  const canWrite = can(user, "network:write");
  const [history, stores] = await Promise.all([
    listCustomerRatings(user),
    canWrite ? listStores(user) : Promise.resolve([]),
  ]);
  const min = customerRatingMin();

  // Synthèse : moyenne des derniers relevés de chaque source, par boutique.
  const byStore = new Map<string, typeof history>();
  for (const row of latestRatings(history)) {
    byStore.set(row.storeId, [...(byStore.get(row.storeId) ?? []), row]);
  }
  const summary = [...byStore.values()]
    .map((rows) => ({
      store: rows[0].store,
      average: averageRating(rows.map((r) => r.rating))!,
      rows,
    }))
    .sort((a, b) => Number(a.average) - Number(b.average));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notes clients"
        description={
          <>
            Relevés des notes Google et plateformes, sur 5.
            <InfoHint
              text={`Une boutique dont la moyenne des derniers relevés est sous ${comma(String(min))}/5 passe en « franchisé en alerte » (réglage CUSTOMER_RATING_MIN).`}
            />
          </>
        }
      >
        {canWrite ? (
          <FormDialog
            action={createCustomerRatingAction}
            title="Nouveau relevé de note"
            testId="new-rating"
            trigger={
              <>
                <Plus /> Saisir une note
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
              <SelectField label="Source" name="source" options={RATING_SOURCE_LABELS} />
              <Field label="Note /5" name="rating" inputMode="decimal" required />
              <Field label="Nombre d'avis" name="reviewCount" inputMode="numeric" />
              <Field
                label="Relevée le"
                name="recordedOn"
                type="date"
                required
                defaultValue={todayParis()}
              />
            </div>
            <TextareaField label="Commentaire" name="comment" rows={2} />
          </FormDialog>
        ) : null}
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>Situation actuelle par boutique</CardTitle>
        </CardHeader>
        <CardContent>
          <Table data-testid="ratings-summary">
            <TableHeader>
              <TableRow>
                <TableHead>Boutique</TableHead>
                <TableHead>Moyenne</TableHead>
                <TableHead>Derniers relevés</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {summary.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={3}
                    className="py-8 text-center text-muted-foreground"
                  >
                    Aucun relevé.
                  </TableCell>
                </TableRow>
              ) : (
                summary.map((line) => (
                  <TableRow key={line.store.id}>
                    <TableCell className="font-medium">
                      {line.store.code} — {line.store.name}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          Number(line.average) < min ? "destructive" : "success"
                        }
                      >
                        {comma(line.average)}/5
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {line.rows
                        .map(
                          (r) =>
                            `${RATING_SOURCE_LABELS[r.source]} ${comma(r.rating)}`
                        )
                        .join(" · ")}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {history.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Historique des relevés</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Boutique</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead className="text-right">Note</TableHead>
                  <TableHead className="text-right">Avis</TableHead>
                  <TableHead>Commentaire</TableHead>
                  {canWrite ? <TableHead /> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.slice(0, 100).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{formatDateFr(row.recordedOn)}</TableCell>
                    <TableCell>
                      {row.store.code} — {row.store.name}
                    </TableCell>
                    <TableCell>{RATING_SOURCE_LABELS[row.source]}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {comma(row.rating)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.reviewCount ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.comment ?? "—"}
                    </TableCell>
                    {canWrite ? (
                      <TableCell className="text-right">
                        <ActionButton
                          action={deleteCustomerRatingAction}
                          hidden={{ id: row.id }}
                          variant="ghost"
                          ariaLabel="Supprimer le relevé"
                        >
                          <Trash2 />
                        </ActionButton>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
