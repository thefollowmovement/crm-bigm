import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionForm } from "@/components/form-dialog";
import {
  Field,
  SelectField,
  TextareaField,
} from "@/components/form-fields";
import { formatDateFr, todayParis } from "@/lib/dates";
import { LEASE_STAGE_LABELS } from "@/lib/labels";
import { formatEUR } from "@/lib/money";
import {
  APPLICATION_DOCS,
  SITE_CRITERIA,
  computeForecast,
  hasForecast,
  siteScore,
} from "@/lib/site-study";
import type {
  getPremises,
  listLeaseEvents,
} from "@/services/premises.service";

import {
  addLeaseEventAction,
  saveApplicationDocsAction,
  saveForecastAction,
  saveLeaseOfferAction,
  saveMarketStudyAction,
  saveQualificationAction,
} from "../actions";

// Onglets d'instruction d'un site (étape 60). Sans droit d'écriture, les
// champs sont désactivés et le bouton disparaît.

type Site = NonNullable<Awaited<ReturnType<typeof getPremises>>>;
type Props = { site: Site; canWrite: boolean };

const SCORE_OPTIONS = {
  "1": "1 — très défavorable",
  "2": "2 — défavorable",
  "3": "3 — moyen",
  "4": "4 — favorable",
  "5": "5 — très favorable",
};

function Section({
  title,
  canWrite,
  action,
  siteId,
  testId,
  children,
}: {
  title: string;
  canWrite: boolean;
  action: Parameters<typeof ActionForm>[0]["action"];
  siteId: string;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {canWrite ? (
          <ActionForm action={action} hidden={{ premisesId: siteId }} testId={testId}>
            {children}
          </ActionForm>
        ) : (
          <fieldset disabled className="space-y-4">
            {children}
          </fieldset>
        )}
      </CardContent>
    </Card>
  );
}

export function QualificationTab({ site, canWrite }: Props) {
  const { score, filled } = siteScore(site);
  return (
    <div className="space-y-4">
      <p className="text-sm" data-testid="site-score">
        Score de l&apos;emplacement :{" "}
        <span className="text-lg font-semibold">
          {score !== null ? `${score}/100` : `incomplet (${filled}/4 critères)`}
        </span>
      </p>
      <Section
        title="Qualification terrain"
        canWrite={canWrite}
        action={saveQualificationAction}
        siteId={site.id}
        testId="qualification-submit"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {SITE_CRITERIA.map((criterion) => (
            <SelectField
              key={criterion.key}
              label={criterion.label}
              name={criterion.key}
              options={SCORE_OPTIONS}
              defaultValue={site[criterion.key]?.toString() ?? ""}
              placeholder="Non noté"
            />
          ))}
        </div>
        <TextareaField
          label="Observations terrain"
          name="fieldNotes"
          defaultValue={site.fieldNotes ?? ""}
        />
      </Section>
    </div>
  );
}

export function MarketStudyTab({ site, canWrite }: Props) {
  return (
    <Section
      title="Étude de marché / note d'opportunité"
      canWrite={canWrite}
      action={saveMarketStudyAction}
      siteId={site.id}
      testId="study-submit"
    >
      <TextareaField
        label="Note d'opportunité"
        name="marketStudy"
        rows={12}
        defaultValue={site.marketStudy ?? ""}
      />
      <p className="text-xs text-muted-foreground">
        Les études complètes (PDF, tableaux) se joignent dans l&apos;onglet Fiche.
      </p>
    </Section>
  );
}

export function ForecastTab({ site, canWrite }: Props) {
  const f = computeForecast(site);
  const lines: [string, string | null][] = [
    ["Coût matière", f.foodCost],
    ["Autres charges variables", f.otherVariable],
    ["Charges fixes (loyer inclus)", f.fixedCosts],
    ["Résultat mensuel", f.result],
    ["Point mort (CA mensuel)", hasForecast(site) ? f.breakEven : null],
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section
        title="Hypothèses mensuelles"
        canWrite={canWrite}
        action={saveForecastAction}
        siteId={site.id}
        testId="forecast-submit"
      >
        <Field label="CA mensuel prévu (€)" name="forecastRevenue" inputMode="decimal" defaultValue={site.forecastRevenue ?? ""} />
        <Field label="Food cost (% du CA)" name="forecastFoodCostPct" inputMode="decimal" defaultValue={site.forecastFoodCostPct ?? ""} />
        <Field label="Masse salariale mensuelle (€)" name="forecastPayroll" inputMode="decimal" defaultValue={site.forecastPayroll ?? ""} />
        <Field label="Autres charges fixes mensuelles (€)" name="forecastOtherFixed" inputMode="decimal" defaultValue={site.forecastOtherFixed ?? ""} />
        <Field label="Autres charges variables (% du CA)" name="forecastVariablePct" inputMode="decimal" defaultValue={site.forecastVariablePct ?? ""} />
      </Section>
      <Card>
        <CardHeader>
          <CardTitle>Prévisionnel d&apos;exploitation</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-2 text-sm" data-testid="forecast-summary">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Loyer (fiche du local)</dt>
              <dd className="tabular-nums">
                {site.monthlyRent ? formatEUR(site.monthlyRent) : "—"}
              </dd>
            </div>
            {lines.map(([label, value]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium tabular-nums">
                  {value === null ? "—" : formatEUR(value)}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}

export function ApplicationTab({ site, canWrite }: Props) {
  const done = new Set(site.applicationDocs);
  return (
    <Section
      title={`Dossier de candidature preneur (${done.size}/${Object.keys(APPLICATION_DOCS).length})`}
      canWrite={canWrite}
      action={saveApplicationDocsAction}
      siteId={site.id}
      testId="application-submit"
    >
      <ul className="space-y-2" data-testid="application-docs">
        {Object.entries(APPLICATION_DOCS).map(([key, label]) => (
          <li key={key}>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="docs"
                value={key}
                defaultChecked={done.has(key)}
              />
              {label}
            </label>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Les pièces elles-mêmes se joignent dans l&apos;onglet Fiche.
      </p>
    </Section>
  );
}

export function LeaseOfferTab({ site, canWrite }: Props) {
  return (
    <Section
      title="Offre de prise à bail"
      canWrite={canWrite}
      action={saveLeaseOfferAction}
      siteId={site.id}
      testId="offer-submit"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date de l'offre" name="offerDate" type="date" defaultValue={site.offerDate ?? ""} />
        <Field label="Loyer mensuel proposé (€)" name="offerRent" inputMode="decimal" defaultValue={site.offerRent ?? ""} />
        <Field label="Franchise de loyer (mois)" name="offerFreeMonths" type="number" min={0} max={36} defaultValue={site.offerFreeMonths ?? ""} />
        <Field label="Montant des travaux (€)" name="offerWorksAmount" inputMode="decimal" defaultValue={site.offerWorksAmount ?? ""} />
      </div>
      <TextareaField label="Paliers de loyer" name="offerSteps" defaultValue={site.offerSteps ?? ""} />
      <TextareaField label="Travaux (nature, prise en charge)" name="offerWorks" defaultValue={site.offerWorks ?? ""} />
    </Section>
  );
}

export function LeaseTab({
  site,
  canWrite,
  events,
}: Props & { events: Awaited<ReturnType<typeof listLeaseEvents>> }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle data-testid="lease-stage">
            Étape actuelle :{" "}
            {site.leaseStage ? LEASE_STAGE_LABELS[site.leaseStage] : "pas commencé"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune étape enregistrée.</p>
          ) : (
            <ul className="space-y-3 text-sm" data-testid="lease-events">
              {events.map((event) => (
                <li key={event.id} className="rounded-lg border p-3">
                  <p className="font-medium">
                    {LEASE_STAGE_LABELS[event.stage]} — {formatDateFr(event.eventDate)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {event.createdBy.firstName} {event.createdBy.lastName}
                  </p>
                  {event.notes ? (
                    <p className="mt-1 whitespace-pre-wrap">{event.notes}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      {canWrite ? (
        <Card>
          <CardHeader>
            <CardTitle>Faire avancer le bail</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm
              action={addLeaseEventAction}
              hidden={{ premisesId: site.id }}
              testId="lease-submit"
              resetOnSuccess
            >
              <SelectField
                label="Étape"
                name="stage"
                options={LEASE_STAGE_LABELS}
                defaultValue={site.leaseStage ?? "LOI"}
              />
              <Field label="Date" name="eventDate" type="date" required defaultValue={todayParis()} />
              <TextareaField label="Commentaire" name="notes" />
            </ActionForm>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
