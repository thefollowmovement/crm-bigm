import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AccessDenied } from "@/components/access-denied";
import { ActionButton, ActionForm } from "@/components/form-dialog";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { OPERATION_CHANNEL_LABELS, OPERATION_KIND_LABELS } from "@/lib/labels";
import { formatEUR } from "@/lib/money";
import { OPERATION_STATUS_LABELS, operationStatus } from "@/lib/operations";
import { getOperation } from "@/services/operations.service";

import {
  addOperationItemAction,
  cancelOperationAction,
  saveOperationResultAction,
  toggleOperationItemAction,
} from "../actions";

export const metadata: Metadata = { title: "Opération" };

export default async function OperationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "operation:read")) return <AccessDenied />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const op = await getOperation(user, id);
  if (!op) notFound();

  const canWrite = can(user, "operation:write");
  const status = operationStatus(op, todayParis());
  const done = op.items.filter((i) => i.done).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">
          <Link href={`/operations?type=${op.kind}`} className="hover:underline">
            {OPERATION_KIND_LABELS[op.kind]}
          </Link>
        </p>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold" data-testid="operation-title">
          {op.title}
          <Badge variant={status === "EN_COURS" ? "success" : "secondary"}>
            {OPERATION_STATUS_LABELS[status]}
          </Badge>
        </h1>
        <p className="text-sm text-muted-foreground">
          {formatDateFr(op.startDate)}
          {op.endDate ? ` → ${formatDateFr(op.endDate)}` : ""}
          {op.product ? ` · ${op.product.name}` : ""}
          {op.promoPrice ? ` · ${formatEUR(op.promoPrice)}` : ""}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle data-testid="operation-progress">
              Mise en place : {done}/{op.items.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {Object.entries(OPERATION_CHANNEL_LABELS).map(([channel, label]) => {
              const items = op.items.filter((i) => i.channel === channel);
              if (items.length === 0) return null;
              return (
                <div key={channel}>
                  <h2 className="mb-2 text-sm font-semibold">{label}</h2>
                  <ul className="space-y-1.5" data-testid={`items-${channel}`}>
                    {items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
                        <span className={item.done ? "text-muted-foreground line-through" : ""}>
                          {item.label}
                        </span>
                        {canWrite ? (
                          <ActionButton
                            key={String(item.done)}
                            action={toggleOperationItemAction}
                            hidden={{ operationId: op.id, itemId: item.id, done: item.done ? "non" : "oui" }}
                            variant={item.done ? "ghost" : "outline"}
                            ariaLabel={`${item.done ? "Annuler" : "Valider"} : ${item.label}`}
                          >
                            {item.done ? "Fait ✓" : "Marquer fait"}
                          </ActionButton>
                        ) : item.done ? (
                          <Badge variant="success">Fait</Badge>
                        ) : (
                          <Badge variant="secondary">À faire</Badge>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {canWrite ? (
              <ActionForm
                action={addOperationItemAction}
                hidden={{ operationId: op.id }}
                submitLabel="Ajouter la ligne"
                className="flex flex-wrap items-end gap-3 border-t pt-4"
                resetOnSuccess
              >
                <SelectField label="Canal" name="channel" options={OPERATION_CHANNEL_LABELS} />
                <Field label="Nouvelle ligne" name="label" required />
              </ActionForm>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Objectif & résultat</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {op.description ? <p className="whitespace-pre-wrap">{op.description}</p> : null}
              <p className="whitespace-pre-wrap">
                <span className="text-muted-foreground">Objectif : </span>
                {op.objective ?? "—"}
              </p>
              {canWrite ? (
                <ActionForm action={saveOperationResultAction} hidden={{ operationId: op.id }} testId="operation-result-submit">
                  <Field label="Date de fin" name="endDate" type="date" defaultValue={op.endDate ?? ""} />
                  <TextareaField label="Résultat constaté" name="result" defaultValue={op.result ?? ""} />
                </ActionForm>
              ) : (
                <p className="whitespace-pre-wrap">
                  <span className="text-muted-foreground">Résultat : </span>
                  {op.result ?? "—"}
                </p>
              )}
            </CardContent>
          </Card>
          {canWrite ? (
            <ActionButton
              key={String(op.isCancelled)}
              action={cancelOperationAction}
              hidden={{ operationId: op.id, cancelled: op.isCancelled ? "non" : "oui" }}
            >
              {op.isCancelled ? "Rétablir l'opération" : "Annuler l'opération"}
            </ActionButton>
          ) : null}
        </div>
      </div>
    </div>
  );
}
