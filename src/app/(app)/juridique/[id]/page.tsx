import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Paperclip, Pencil, Plus } from "lucide-react";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { formatEUR } from "@/lib/money";
import {
  LEGAL_CASE_STATUS_LABELS,
  LEGAL_CASE_TYPE_LABELS,
} from "@/lib/labels";
import { getLegalCase, legalReference } from "@/services/legal.service";
import { listStores } from "@/services/stores.service";
import { AccessDenied } from "@/components/access-denied";
import { EntityHistory } from "@/components/entity-history";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { ActionButton, FormDialog } from "@/components/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import {
  addLegalEventAction,
  attachLegalFileAction,
  decideAgreementAction,
  updateLegalCaseAction,
} from "../actions";
import { LegalCaseFields } from "../fields";

export const metadata: Metadata = { title: "Dossier juridique" };

export default async function LegalCasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "legal:read")) return <AccessDenied />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const row = await getLegalCase(user, id);
  if (!row) notFound();

  const canWrite = can(user, "legal:write");
  const canDecide = canWrite && can(user, "direction:cockpit");
  const stores = canWrite ? await listStores(user) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold" data-testid="legal-title">
            {legalReference(row.number)} — {row.title}
          </h1>
          <Badge variant="outline">{LEGAL_CASE_TYPE_LABELS[row.type]}</Badge>
          <Badge
            variant={row.status === "A_VALIDER" ? "warning" : "secondary"}
            data-testid="legal-status"
          >
            {LEGAL_CASE_STATUS_LABELS[row.status]}
          </Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          {canDecide && row.status === "A_VALIDER" ? (
            <>
              <ActionButton
                action={decideAgreementAction}
                hidden={{ caseId: row.id, decision: "VALIDER" }}
                variant="default"
                testId="agreement-approve"
              >
                Valider l&apos;accord
              </ActionButton>
              <ActionButton
                action={decideAgreementAction}
                hidden={{ caseId: row.id, decision: "REFUSER" }}
              >
                Refuser
              </ActionButton>
            </>
          ) : null}
          {canWrite && row.status !== "A_VALIDER" ? (
            <FormDialog
              action={updateLegalCaseAction}
              title="Modifier le dossier"
              hidden={{ caseId: row.id }}
              variant="outline"
              trigger={
                <>
                  <Pencil /> Modifier
                </>
              }
            >
              <SelectField
                label="Statut"
                name="status"
                defaultValue={row.status}
                options={{ OUVERT: "Ouvert", EN_COURS: "En cours", CLOS: "Clos" }}
              />
              <LegalCaseFields stores={stores} values={row} />
            </FormDialog>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Dossier</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Boutique</dt>
                <dd>
                  {row.store ? (
                    <Link
                      href={`/boutiques/${row.store.id}`}
                      className="text-brand hover:underline"
                    >
                      {row.store.code} — {row.store.name}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Tiers</dt>
                <dd>{row.counterparty ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Montant</dt>
                <dd>{row.amount ? formatEUR(row.amount) : "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Ouvert le</dt>
                <dd>{formatDateFr(row.openedOn)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">
                  Prochaine échéance
                </dt>
                <dd>{formatDateFr(row.dueDate)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Clos le</dt>
                <dd>{formatDateFr(row.closedOn)}</dd>
              </div>
            </dl>
            {row.validatedBy ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Accord validé par {row.validatedBy.firstName}{" "}
                {row.validatedBy.lastName}.
              </p>
            ) : null}
            {row.description ? (
              <p className="mt-4 whitespace-pre-wrap text-sm">{row.description}</p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Pièces du dossier</CardTitle>
            {canWrite ? (
              <FormDialog
                action={attachLegalFileAction}
                title="Ajouter une pièce"
                hidden={{ caseId: row.id }}
                variant="outline"
                size="sm"
                submitLabel="Ajouter"
                trigger={
                  <>
                    <Paperclip /> Ajouter
                  </>
                }
              >
                <Field label="Titre" name="title" />
                <Field label="Fichier" name="file" type="file" required />
              </FormDialog>
            ) : null}
          </CardHeader>
          <CardContent>
            {row.attachments.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune pièce.</p>
            ) : (
              <ul className="list-inside list-disc space-y-1 text-sm">
                {row.attachments.map((a) => (
                  <li key={a.id}>
                    <a
                      href={`/api/files/${a.id}`}
                      className="underline-offset-2 hover:underline"
                    >
                      {a.title ?? a.originalName}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Suivi</CardTitle>
          {canWrite ? (
            <FormDialog
              action={addLegalEventAction}
              title="Ajouter un événement"
              hidden={{ caseId: row.id }}
              variant="outline"
              size="sm"
              testId="new-legal-event"
              submitLabel="Ajouter"
              trigger={
                <>
                  <Plus /> Événement
                </>
              }
            >
              <Field
                label="Date"
                name="eventDate"
                type="date"
                required
                defaultValue={todayParis()}
              />
              <TextareaField label="Note" name="note" required />
            </FormDialog>
          ) : null}
        </CardHeader>
        <CardContent>
          {row.events.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun événement.</p>
          ) : (
            <ul className="space-y-3 text-sm" data-testid="legal-events">
              {row.events.map((event) => (
                <li key={event.id} className="border-l-2 pl-3">
                  <div className="text-xs text-muted-foreground">
                    {formatDateFr(event.eventDate)} — {event.createdBy.firstName}{" "}
                    {event.createdBy.lastName}
                  </div>
                  <div className="whitespace-pre-wrap">{event.note}</div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <EntityHistory user={user} tableName="legal_cases" recordId={row.id} />
    </div>
  );
}
