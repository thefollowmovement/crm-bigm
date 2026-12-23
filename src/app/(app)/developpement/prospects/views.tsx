import type { ReactNode } from "react";

import { formatDateFr } from "@/lib/dates";
import { dipWarning } from "@/lib/dip";
import { FINANCING_STATUS_LABELS } from "@/lib/labels";
import { formatEUR } from "@/lib/money";
import type { listProspects } from "@/services/prospects.service";

// Vues du pipeline (étape 60) : tâches DEV-09 à DEV-11 du référentiel.

type Prospect = Awaited<ReturnType<typeof listProspects>>[number];
type Column = { head: string; cell: (p: Prospect) => ReactNode };

const money = (v: string | null) => (v ? formatEUR(v) : "—");
const pct = (v: string | null) => (v ? `${v.replace(".", ",")} %` : "—");

export const PROSPECT_VIEWS: Record<
  string,
  { label: string; description: string; columns: Column[] }
> = {
  qualification: {
    label: "Qualification",
    description: "Profil, capacité financière et financement des candidats.",
    columns: [
      { head: "Profil", cell: (p) => p.profile ?? "—" },
      { head: "Budget", cell: (p) => money(p.budget) },
      { head: "Apport", cell: (p) => money(p.personalContribution) },
      {
        head: "Financement",
        cell: (p) =>
          p.financingStatus ? FINANCING_STATUS_LABELS[p.financingStatus] : "—",
      },
    ],
  },
  package: {
    label: "Package franchise",
    description: "Présentation et négociation des conditions.",
    columns: [
      { head: "Présenté le", cell: (p) => formatDateFr(p.packagePresentedDate) },
      { head: "Droit d'entrée", cell: (p) => money(p.entryFee) },
      { head: "Redevance", cell: (p) => pct(p.royaltyPct) },
    ],
  },
  juridique: {
    label: "DIP & contrat",
    description: "DIP, contrat de franchise, droits d'entrée et signature.",
    columns: [
      { head: "DIP remis", cell: (p) => formatDateFr(p.dipDate) },
      { head: "Contrat envoyé", cell: (p) => formatDateFr(p.franchiseContractSentDate) },
      { head: "Droits payés", cell: (p) => formatDateFr(p.entryFeePaidDate) },
      { head: "Signature", cell: (p) => formatDateFr(p.franchiseSignedDate) },
      {
        head: "Délai DIP",
        cell: (p) =>
          dipWarning(p) ? (
            <span className="font-medium text-destructive">À vérifier</span>
          ) : (
            "—"
          ),
      },
    ],
  },
};
