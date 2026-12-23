import { ActionForm } from "@/components/form-dialog";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dipWarning } from "@/lib/dip";
import { FINANCING_STATUS_LABELS } from "@/lib/labels";
import type { getProspect } from "@/services/prospects.service";

import {
  saveFinancingAction,
  saveLegalStepsAction,
  savePackageAction,
} from "../actions";

// Candidat franchisé (étape 60) : financement, package, suivi juridique.

type Prospect = NonNullable<Awaited<ReturnType<typeof getProspect>>>;

export function CandidateCards({ prospect }: { prospect: Prospect }) {
  const warning = dipWarning(prospect);
  const hidden = { prospectId: prospect.id };
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card id="qualification">
        <CardHeader>
          <CardTitle>Qualification & financement</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm
            action={saveFinancingAction}
            hidden={hidden}
            testId="financing-submit"
          >
            <TextareaField label="Profil" name="profile" defaultValue={prospect.profile ?? ""} />
            <Field label="Capacité financière (€)" name="budget" inputMode="decimal" defaultValue={prospect.budget ?? ""} />
            <Field label="Apport personnel (€)" name="personalContribution" inputMode="decimal" defaultValue={prospect.personalContribution ?? ""} />
            <SelectField label="Financement" name="financingStatus" options={FINANCING_STATUS_LABELS} defaultValue={prospect.financingStatus ?? ""} placeholder="—" />
            <TextareaField label="Détail du financement" name="financingNotes" defaultValue={prospect.financingNotes ?? ""} />
          </ActionForm>
        </CardContent>
      </Card>

      <Card id="package">
        <CardHeader>
          <CardTitle>Package franchise</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm
            action={savePackageAction}
            hidden={hidden}
            testId="package-submit"
          >
            <Field label="Présenté le" name="packagePresentedDate" type="date" defaultValue={prospect.packagePresentedDate ?? ""} />
            <Field label="Droit d'entrée (€)" name="entryFee" inputMode="decimal" defaultValue={prospect.entryFee ?? ""} />
            <Field label="Redevance (% du CA)" name="royaltyPct" inputMode="decimal" defaultValue={prospect.royaltyPct ?? ""} />
            <TextareaField label="Négociation des conditions" name="packageNotes" rows={5} defaultValue={prospect.packageNotes ?? ""} />
          </ActionForm>
        </CardContent>
      </Card>

      <Card id="juridique">
        <CardHeader>
          <CardTitle>DIP, contrat & signature</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {warning ? (
            <p className="text-sm font-medium text-destructive" data-testid="dip-warning">
              {warning}
            </p>
          ) : null}
          <ActionForm
            action={saveLegalStepsAction}
            hidden={hidden}
            testId="legal-steps-submit"
          >
            <Field label="DIP remis le" name="dipDate" type="date" defaultValue={prospect.dipDate ?? ""} />
            <Field label="Contrat de franchise envoyé le" name="franchiseContractSentDate" type="date" defaultValue={prospect.franchiseContractSentDate ?? ""} />
            <Field label="Droits d'entrée payés le" name="entryFeePaidDate" type="date" defaultValue={prospect.entryFeePaidDate ?? ""} />
            <Field label="Contrat signé le" name="franchiseSignedDate" type="date" defaultValue={prospect.franchiseSignedDate ?? ""} />
          </ActionForm>
          <p className="text-xs text-muted-foreground">
            Les documents signés se joignent dans la carte « Documents ».
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
