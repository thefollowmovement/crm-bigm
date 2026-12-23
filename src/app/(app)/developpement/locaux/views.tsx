import type { ReactNode } from "react";

import { formatDateFr } from "@/lib/dates";
import {
  LEASE_STAGE_LABELS,
  PREMISES_SOURCE_LABELS,
  SITE_DECISION_LABELS,
} from "@/lib/labels";
import { formatEUR } from "@/lib/money";
import {
  APPLICATION_DOCS,
  computeForecast,
  hasForecast,
  siteScore,
} from "@/lib/site-study";
import type { listPremises } from "@/services/premises.service";

// Vues de la base de locaux (étape 60) : une par tâche DEV-01 à DEV-08 du
// référentiel. Chaque vue ne montre que les colonnes utiles à la tâche.

type Site = Awaited<ReturnType<typeof listPremises>>[number];
type Column = { head: string; cell: (site: Site) => ReactNode };
export type SiteView = {
  label: string;
  tab: string; // onglet ouvert sur la fiche
  description: string;
  columns: Column[];
};

const money = (v: string | null) => (v ? formatEUR(v) : "—");
const note = (v: number | null) => (v === null ? "—" : `${v}/5`);
const scoreCell = (site: Site) => {
  const { score, filled } = siteScore(site);
  return score !== null ? `${score}/100` : filled > 0 ? `${filled}/4 notés` : "—";
};

export const SITE_VIEWS: Record<string, SiteView> = {
  sourcing: {
    label: "Sourcing",
    tab: "fiche",
    description: "Emplacements repérés : agents, foncières, annonces, réseau.",
    columns: [
      { head: "Origine", cell: (s) => (s.source ? PREMISES_SOURCE_LABELS[s.source] : "—") },
      { head: "Agent", cell: (s) => s.agent?.name ?? "—" },
      { head: "Surface", cell: (s) => (s.surfaceM2 ? `${s.surfaceM2} m²` : "—") },
      { head: "Loyer", cell: (s) => money(s.monthlyRent) },
    ],
  },
  qualification: {
    label: "Qualification",
    tab: "qualification",
    description: "Flux, concurrence, zone de chalandise et accessibilité, notés de 1 à 5.",
    columns: [
      { head: "Flux", cell: (s) => note(s.footfallScore) },
      { head: "Concurrence", cell: (s) => note(s.competitionScore) },
      { head: "Chalandise", cell: (s) => note(s.catchmentScore) },
      { head: "Accessibilité", cell: (s) => note(s.accessibilityScore) },
    ],
  },
  scoring: {
    label: "Scoring",
    tab: "qualification",
    description: "Score sur 100 des emplacements dont les quatre critères sont notés.",
    columns: [
      { head: "Score", cell: scoreCell },
      { head: "Loyer", cell: (s) => money(s.monthlyRent) },
      { head: "Décision", cell: (s) => (s.decision ? SITE_DECISION_LABELS[s.decision] : "—") },
    ],
  },
  etude: {
    label: "Études",
    tab: "etude",
    description: "Étude de marché et note d'opportunité de chaque site.",
    columns: [
      { head: "Note d'opportunité", cell: (s) => (s.marketStudy ? "Rédigée" : "À rédiger") },
      { head: "Score", cell: scoreCell },
    ],
  },
  previsionnel: {
    label: "Prévisionnel",
    tab: "previsionnel",
    description: "Prévisionnel mensuel et point mort par site.",
    columns: [
      { head: "CA prévu", cell: (s) => money(s.forecastRevenue) },
      { head: "Résultat prévu", cell: (s) => money(computeForecast(s).result) },
      {
        head: "Point mort",
        cell: (s) => (hasForecast(s) ? money(computeForecast(s).breakEven) : "—"),
      },
    ],
  },
  dossier: {
    label: "Dossier preneur",
    tab: "dossier",
    description: "Pièces réunies pour le dossier de candidature.",
    columns: [
      {
        head: "Pièces réunies",
        cell: (s) => `${s.applicationDocs.length}/${Object.keys(APPLICATION_DOCS).length}`,
      },
    ],
  },
  offre: {
    label: "Offre de bail",
    tab: "offre",
    description: "Offres de prise à bail : loyer proposé, franchise, paliers et travaux.",
    columns: [
      { head: "Loyer demandé", cell: (s) => money(s.monthlyRent) },
      { head: "Loyer proposé", cell: (s) => money(s.offerRent) },
      { head: "Franchise", cell: (s) => (s.offerFreeMonths === null ? "—" : `${s.offerFreeMonths} mois`) },
      { head: "Travaux", cell: (s) => money(s.offerWorksAmount) },
      { head: "Offre du", cell: (s) => formatDateFr(s.offerDate) },
    ],
  },
  bail: {
    label: "Suivi du bail",
    tab: "bail",
    description: "De la LOI à la signature.",
    columns: [
      { head: "Étape", cell: (s) => (s.leaseStage ? LEASE_STAGE_LABELS[s.leaseStage] : "Pas commencé") },
      { head: "Loyer proposé", cell: (s) => money(s.offerRent) },
    ],
  },
};

export const DEFAULT_COLUMNS: Column[] = [
  { head: "Surface", cell: (s) => (s.surfaceM2 ? `${s.surfaceM2} m²` : "—") },
  { head: "Loyer", cell: (s) => money(s.monthlyRent) },
  { head: "Droit au bail", cell: (s) => money(s.leaseRights) },
  { head: "Score", cell: scoreCell },
];
