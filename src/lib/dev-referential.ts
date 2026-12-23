// Référentiel d'activités de la Direction du développement (étape 61) :
// 24 tâches en 4 blocs. Source unique du menu du pôle et de la page
// /developpement/referentiel. Fichier pur (utilisé côté client par la barre
// latérale).

export type ReferentialTask = {
  code: string;
  label: string; // libellé court (menu)
  detail: string; // libellé complet du référentiel
  href: string;
  permission: string;
};

export type ReferentialSection = { title: string; tasks: ReferentialTask[] };
export type ReferentialBlock = { title: string; sections: ReferentialSection[] };

const locaux = (vue: string) => `/developpement/locaux?vue=${vue}`;
const prospects = (vue: string) => `/developpement/prospects?vue=${vue}`;

const task = (
  code: string,
  label: string,
  detail: string,
  href: string,
  permission: string
): ReferentialTask => ({ code, label, detail, href, permission });

export const DEV_REFERENTIAL: ReferentialBlock[] = [
  {
    title: "Développement",
    sections: [
      {
        title: "Sourcing & emplacements",
        tasks: [
          task("DEV-01", "Veille et sourcing", "Veille et sourcing d'emplacements — agents, foncières, annonces, réseau", locaux("sourcing"), "development:read"),
          task("DEV-02", "Qualification terrain", "Qualification terrain — flux, concurrence, zone de chalandise, accessibilité", locaux("qualification"), "development:read"),
          task("DEV-03", "Scoring d'emplacement", "Scoring d'emplacement", locaux("scoring"), "development:read"),
          task("DEV-04", "Études de marché", "Étude de marché / note d'opportunité par site", locaux("etude"), "development:read"),
          task("DEV-05", "Prévisionnel par site", "Prévisionnel d'exploitation par site — CA, food cost, masse salariale, point mort", locaux("previsionnel"), "development:read"),
        ],
      },
      {
        title: "Immobilier & juridique du local",
        tasks: [
          task("DEV-06", "Dossier preneur", "Montage du dossier de candidature preneur", locaux("dossier"), "development:read"),
          task("DEV-07", "Offre de prise à bail", "Offre de prise à bail — rédaction et négociation : franchise, paliers, travaux", locaux("offre"), "development:read"),
          task("DEV-08", "Suivi du bail", "Suivi du processus bail — LOI → négociation → signature", locaux("bail"), "development:read"),
        ],
      },
      {
        title: "Réseau franchise",
        tasks: [
          task("DEV-09", "Candidats franchisés", "Qualification des candidats franchisés — profil, capacité financière, financement", prospects("qualification"), "development:read"),
          task("DEV-10", "Package franchise", "Package franchise — présentation et négociation des conditions", prospects("package"), "development:read"),
          task("DEV-11", "DIP, contrat, signature", "Suivi juridique — DIP, contrat de franchise, paiement des droits d'entrée, signature", prospects("juridique"), "development:read"),
        ],
      },
      {
        title: "Développement corporate",
        tasks: [
          task("DEV-12", "Business plans", "Business plans et modèles financiers", "/documents/rubrique/business-plans", "document:read"),
          task("DEV-13", "Pitch decks", "Pitch decks et supports de développement", "/documents/rubrique/pitch-decks", "document:read"),
        ],
      },
    ],
  },
  {
    title: "Contrôle de gestion",
    sections: [
      {
        title: "Coût matière",
        tasks: [
          task("CDG-01", "Fiches techniques", "Fiches techniques et food cost par produit", "/foodcost", "foodcost:read"),
          task("CDG-02", "Produits promotionnels", "Produits promotionnels — mise en place sur place et sur les plateformes", "/operations?type=PROMOTION", "operation:read"),
        ],
      },
    ],
  },
  {
    title: "Gestion de succursales",
    sections: [
      {
        title: "Exploitation",
        tasks: [
          task("SUC-01", "Performances du jour", "Suivi des performances quotidiennes et hebdomadaires — CA, tickets, panier moyen", "/succursales/performances", "branch:operate"),
          task("SUC-02", "Audits process / qualité", "Suivi des audits process / qualité", "/animation/visites?type=AUDIT&reseau=succursales", "visit:read"),
          task("SUC-03", "Food cost en boutique", "Pilotage du food cost en boutique", "/achats?reseau=succursales", "purchase:read"),
          task("SUC-04", "Stratégies promo", "Stratégies promotionnelles — mise en place pour atteindre les objectifs", "/operations?type=STRATEGIE", "operation:read"),
        ],
      },
      {
        title: "Équipes",
        tasks: [
          task("SUC-05", "Recrutement", "Recrutement", "/succursales/recrutement", "branch:team"),
          task("SUC-06", "Plannings & masse salariale", "Plannings et pilotage de la masse salariale", "/succursales/planning", "branch:team"),
          task("SUC-07", "Personnel & disciplinaire", "Gestion disciplinaire et administration du personnel", "/succursales/personnel", "branch:team"),
        ],
      },
    ],
  },
  {
    title: "Gestion de la relation",
    sections: [
      {
        title: "Coordination interne",
        tasks: [
          task("REL-01", "Demandes communication", "Interface animateurs réseau / TFM — toutes demandes liées à la communication", "/communication", "commtask:read"),
          task("REL-02", "Nouveaux produits (bornes)", "Mise en place des nouveaux produits sur les différentes bornes", "/operations?type=NOUVEAU_PRODUIT", "operation:read"),
        ],
      },
    ],
  },
];

export const DEV_TASKS: ReferentialTask[] = DEV_REFERENTIAL.flatMap((block) =>
  block.sections.flatMap((section) => section.tasks)
);

// Modules que le menu du référentiel couvre : ils ne sont pas répétés dans
// « Autres modules » pour le pôle développement.
export const DEV_COVERED_HREFS = new Set([
  "/developpement/referentiel",
  ...DEV_TASKS.map((t) => t.href.split("?")[0]).filter(
    // Ces entrées restent utiles sous leur forme complète (tout le réseau).
    (path) => path !== "/achats" && path !== "/animation/visites"
  ),
]);
