// Référentiel d'activités du pôle Fournisseurs & livraison (étape 62) : lien
// fournisseur DPS, plateformes de livraison, transverse. Source unique du menu
// du pôle et de la page /appro. Fichier pur (utilisé côté client).

import type { ReferentialBlock, ReferentialTask } from "@/lib/dev-referential";

const task = (
  code: string,
  label: string,
  detail: string,
  href: string,
  permission: string
): ReferentialTask => ({ code, label, detail, href, permission });

export const APPRO_REFERENTIAL: ReferentialBlock[] = [
  {
    title: "Fournisseur DPS",
    sections: [
      {
        title: "Commandes & relation",
        tasks: [
          task("DPS-01", "Commandes & livraisons", "Relation DPS : suivi des commandes et des livraisons vers les dépôts", "/appro/commandes", "supply:read"),
          task("DPS-02", "Stocks centrale", "Stocks et approvisionnement des produits Big M à la centrale DPS", "/appro/inventaires?vue=stocks", "supply:read"),
          task("DPS-03", "Visites centrale", "Visites à la centrale (3 à 4 par mois)", "/appro/suivi?type=VISITE_CENTRALE", "supply:read"),
          task("DPS-04", "Ruptures", "Contact avec la centrale pour gérer les ruptures", "/appro/ruptures", "supply:read"),
          task("DPS-05", "Emballages", "Commandes d'emballages Big M", "/appro/commandes?categorie=EMBALLAGE", "supply:read"),
          task("DPS-06", "Sauces", "Commandes de sauces Big M", "/appro/commandes?categorie=SAUCE", "supply:read"),
          task("DPS-07", "Stats fournisseurs", "Envoi trimestriel des statistiques de vente aux fournisseurs (Oasis, Ezdo…)", "/appro/statistiques", "supply:read"),
          task("DPS-08", "Contacts dépôts", "Échanges quotidiens avec les dépôts DPS (WhatsApp)", "/appro/depots", "supply:read"),
          task("DPS-09", "Réunions DPS", "Réunions avec DPS : ruptures, retards, litiges", "/appro/suivi?type=REUNION_DPS", "supply:read"),
          task("DPS-10", "Mercuriale", "Mercuriale : prix, références, articles ajoutés, arrêtés ou remplacés", "/appro/articles", "supply:read"),
        ],
      },
      {
        title: "Stocks & inventaires",
        tasks: [
          task("DPS-11", "Inventaires dépôts", "Inventaire des dépôts 2 fois par mois et relance des dépôts en retard", "/appro/inventaires", "supply:read"),
          task("DPS-12", "Analyse des écarts", "Centralisation et analyse des inventaires : écarts, consommations", "/appro/inventaires?vue=analyse", "supply:read"),
          task("DPS-13", "Dispatch fournitures", "Dispatch des fournitures vers les dépôts (packaging, sacs kraft, jouets…)", "/appro/commandes?nature=DISPATCH", "supply:read"),
        ],
      },
      {
        title: "Packaging & calendriers",
        tasks: [
          task("DPS-14", "Évolution packaging", "Évolution du packaging (sacs kraft, feuilles cheese, sac R8 menu kids)", "/appro/packaging", "supply:read"),
          task("DPS-15", "Jouets menu enfants", "Calendrier des jouets du menu enfants : commande, conditionnement, répartition, stock", "/appro/calendriers?type=JOUETS", "supply:read"),
          task("DPS-16", "Concept store", "Calendrier du concept store Big M (thermos, mugs, casquettes…)", "/appro/calendriers?type=MERCH", "supply:read"),
        ],
      },
    ],
  },
  {
    title: "Plateformes de livraison",
    sections: [
      {
        title: "Contrats & restaurants",
        tasks: [
          task("LIV-01", "Contrats", "Contrats Uber Eats et Deliveroo : commissions, conditions, bonus", "/livraison/contrats", "delivery:read"),
          task("LIV-02", "Restaurants", "Inscription et activation des restaurants, suivi du statut", "/livraison/restaurants", "delivery:read"),
          task("LIV-03", "Menus, prix, photos", "Menus, prix et photos cohérents entre Uber Eats, Deliveroo et l'appli", "/livraison/menus", "delivery:read"),
          task("LIV-04", "Promotions", "Promotions et opérations commerciales", "/operations?type=PROMOTION", "operation:read"),
        ],
      },
      {
        title: "Suivi",
        tasks: [
          task("LIV-05", "Incidents", "Incidents : store fermé, mauvaises notes, réclamations, remboursements", "/livraison/incidents", "delivery:read"),
          task("LIV-06", "Performances", "Performances par restaurant et par plateforme : CA, commandes, notes, annulations", "/livraison/performances", "delivery:read"),
          task("LIV-07", "Appli Big M", "Suivi du prestataire de l'appli Big M : bugs et évolutions", "/livraison/appli", "delivery:read"),
        ],
      },
      {
        title: "Points hebdomadaires",
        tasks: [
          task("LIV-08", "Point Uber Eats", "Point hebdomadaire avec Uber Eats", "/appro/suivi?type=POINT_UBER_EATS", "supply:read"),
          task("LIV-09", "Point Savour", "Point hebdomadaire avec Savour, co-gestionnaire du réseau", "/appro/suivi?type=POINT_SAVOUR", "supply:read"),
        ],
      },
    ],
  },
  {
    title: "Transverse",
    sections: [
      {
        title: "Franchisés & direction",
        tasks: [
          task("TRA-01", "Échanges franchisés", "Interlocuteur des franchisés sur ces sujets", "/echanges", "exchange:read"),
          task("TRA-02", "Reporting direction", "Reporting régulier à la direction Big M", "/appro/reporting", "supply:read"),
        ],
      },
    ],
  },
];

export const APPRO_TASKS: ReferentialTask[] = APPRO_REFERENTIAL.flatMap((block) =>
  block.sections.flatMap((section) => section.tasks)
);

// Modules que le menu du pôle couvre : pas répétés dans « Autres modules ».
export const APPRO_COVERED_HREFS = new Set([
  "/appro",
  ...APPRO_TASKS.map((t) => t.href.split("?")[0]),
]);
