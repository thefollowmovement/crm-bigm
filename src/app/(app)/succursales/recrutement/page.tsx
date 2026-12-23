import type { Metadata } from "next";
import { Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { ActionButton, FormDialog } from "@/components/form-dialog";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr } from "@/lib/dates";
import {
  EMPLOYEE_CONTRACT_TYPE_LABELS,
  JOB_CANDIDATE_STATUS_LABELS,
  JOB_OPENING_STATUS_LABELS,
} from "@/lib/labels";
import { listSuccursales } from "@/services/branch-stats.service";
import { listJobOpenings } from "@/services/branch-team.service";

import {
  addCandidateAction,
  candidateStatusAction,
  createOpeningAction,
  openingStatusAction,
} from "./actions";

export const metadata: Metadata = { title: "Recrutement des succursales" };

export default async function RecruitmentPage() {
  const user = await requireUser();
  if (!can(user, "branch:team")) return <AccessDenied />;
  const [openings, stores] = await Promise.all([
    listJobOpenings(user),
    listSuccursales(user),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recrutement"
        description="Postes à pourvoir et candidatures des succursales."
      >
        {stores.length > 0 ? (
          <FormDialog
            action={createOpeningAction}
            trigger={
              <>
                <Plus /> Nouveau poste
              </>
            }
            title="Poste à pourvoir"
            testId="new-opening-button"
            submitLabel="Ouvrir le poste"
          >
            <SelectField
              label="Succursale"
              name="storeId"
              options={stores.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }))}
            />
            <Field label="Intitulé du poste" name="title" required />
            <SelectField label="Contrat" name="contractType" options={EMPLOYEE_CONTRACT_TYPE_LABELS} />
            <Field label="Prise de poste souhaitée" name="neededDate" type="date" />
            <TextareaField label="Notes" name="notes" />
          </FormDialog>
        ) : null}
      </PageHeader>

      {openings.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucun poste ouvert.</p>
      ) : null}

      {openings.map((opening) => (
        <Card key={opening.id} data-testid="job-opening">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {opening.title} — {opening.store.code} {opening.store.name}
              </span>
              <Badge variant={opening.status === "OUVERT" ? "success" : "secondary"}>
                {JOB_OPENING_STATUS_LABELS[opening.status]}
              </Badge>
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              {EMPLOYEE_CONTRACT_TYPE_LABELS[opening.contractType]}
              {opening.neededDate ? ` · pour le ${formatDateFr(opening.neededDate)}` : ""}
              {opening.notes ? ` · ${opening.notes}` : ""}
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {opening.candidates.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune candidature.</p>
            ) : (
              <ul className="divide-y">
                {opening.candidates.map((candidate) => (
                  <li key={candidate.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <div>
                      <p className="font-medium">{candidate.name}</p>
                      <p className="text-muted-foreground">
                        {[candidate.phone, candidate.email, candidate.notes].filter(Boolean).join(" · ")}
                      </p>
                      {candidate.attachments.map((file) => (
                        <a key={file.id} href={`/api/files/${file.id}`} className="mr-3 underline">
                          {file.originalName}
                        </a>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge variant={candidate.status === "RETENU" ? "success" : "secondary"}>
                        {JOB_CANDIDATE_STATUS_LABELS[candidate.status]}
                      </Badge>
                      {Object.entries(JOB_CANDIDATE_STATUS_LABELS)
                        .filter(([value]) => value !== candidate.status && value !== "RECU")
                        .map(([value, label]) => (
                          <ActionButton
                            key={value}
                            action={candidateStatusAction}
                            hidden={{ candidateId: candidate.id, status: value }}
                            variant="ghost"
                            ariaLabel={`${label} : ${candidate.name}`}
                          >
                            {label}
                          </ActionButton>
                        ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              <FormDialog
                action={addCandidateAction}
                trigger={
                  <>
                    <Plus /> Candidature
                  </>
                }
                title={`Candidature — ${opening.title}`}
                hidden={{ openingId: opening.id }}
              >
                <Field label="Nom et prénom" name="name" required />
                <Field label="Téléphone" name="phone" />
                <Field label="E-mail" name="email" type="email" />
                <Field label="CV" name="cv" type="file" />
                <TextareaField label="Notes" name="notes" />
              </FormDialog>
              {Object.entries({ POURVU: "Poste pourvu", ANNULE: "Annuler le poste", OUVERT: "Rouvrir" })
                .filter(([value]) =>
                  opening.status === "OUVERT" ? value !== "OUVERT" : value === "OUVERT"
                )
                .map(([value, label]) => (
                  <ActionButton
                    key={value}
                    action={openingStatusAction}
                    hidden={{ openingId: opening.id, status: value }}
                    variant="outline"
                  >
                    {label}
                  </ActionButton>
                ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
