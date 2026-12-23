import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AccessDenied } from "@/components/access-denied";
import { ActionForm } from "@/components/form-dialog";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/current-user";
import { ForbiddenError } from "@/lib/authz/guards";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { DISCIPLINARY_TYPE_LABELS } from "@/lib/labels";
import { listSuccursales } from "@/services/branch-stats.service";
import { getTeamMember } from "@/services/branch-team.service";

import { addDisciplinaryAction, updateTeamMemberAction } from "../actions";
import { MemberFields } from "../fields";

export const metadata: Metadata = { title: "Fiche salarié" };

export default async function TeamMemberPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "branch:team")) return <AccessDenied />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [employee, stores] = await Promise.all([
    getTeamMember(user, id).catch((error) => {
      // Salarié du siège ou d'un franchisé : on ne confirme pas son existence.
      if (error instanceof ForbiddenError) notFound();
      throw error;
    }),
    listSuccursales(user),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground">
          <Link href="/succursales/personnel" className="hover:underline">
            Personnel des succursales
          </Link>
        </p>
        <h1 className="text-2xl font-semibold" data-testid="team-member-title">
          {employee.firstName} {employee.lastName}
        </h1>
        <p className="text-sm text-muted-foreground">
          {employee.position} — {employee.store?.code} {employee.store?.name}
        </p>
        {can(user, "hr:read") ? (
          <Link href={`/rh/salaries/${employee.id}`} className="text-sm underline">
            Ouvrir la fiche RH complète
          </Link>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Administration</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm
              action={updateTeamMemberAction}
              hidden={{ employeeId: employee.id }}
              testId="team-member-submit"
            >
              <MemberFields stores={stores} values={employee} />
              <SelectField
                label="En poste"
                name="isActive"
                options={{ oui: "Oui", non: "Non (sorti)" }}
                defaultValue={employee.isActive ? "oui" : "non"}
              />
            </ActionForm>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Suivi disciplinaire</CardTitle>
            </CardHeader>
            <CardContent>
              {employee.records.length === 0 ? (
                <p className="text-sm text-muted-foreground">Rien au dossier.</p>
              ) : (
                <ul className="space-y-3 text-sm" data-testid="disciplinary-records">
                  {employee.records.map((record) => (
                    <li key={record.id} className="rounded-lg border p-3">
                      <p className="font-medium">
                        {DISCIPLINARY_TYPE_LABELS[record.type]} — {formatDateFr(record.date)}
                      </p>
                      <p className="whitespace-pre-wrap">{record.reason}</p>
                      {record.decision ? (
                        <p className="text-muted-foreground">Suite : {record.decision}</p>
                      ) : null}
                      {record.attachments.map((file) => (
                        <a key={file.id} href={`/api/files/${file.id}`} className="mr-3 underline">
                          {file.originalName}
                        </a>
                      ))}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Ajouter au dossier</CardTitle>
            </CardHeader>
            <CardContent>
              <ActionForm
                action={addDisciplinaryAction}
                hidden={{ employeeId: employee.id }}
                submitLabel="Ajouter"
                testId="disciplinary-submit"
                resetOnSuccess
              >
                <SelectField label="Nature" name="type" options={DISCIPLINARY_TYPE_LABELS} />
                <Field label="Date" name="date" type="date" required defaultValue={todayParis()} />
                <TextareaField label="Motif" name="reason" required />
                <TextareaField label="Décision / suite" name="decision" />
                <Field label="Pièce jointe" name="file" type="file" />
              </ActionForm>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
