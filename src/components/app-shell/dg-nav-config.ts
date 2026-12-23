import {
  Banknote,
  BookOpen,
  Building,
  FileText,
  Gavel,
  ListTree,
  Network,
  Rocket,
  Sprout,
  TabletSmartphone,
  Truck,
  LayoutDashboard,
  type LucideIcon,
} from "lucide-react";

import { APPRO_REFERENTIAL } from "@/lib/appro-referential";
import { DEV_REFERENTIAL } from "@/lib/dev-referential";

// Menu du pôle DG (étape 56) : reproduit l'arborescence transmise par la
// direction générale. Il remplace le menu par pôles pour ADMIN et DIRECTION ;
// les modules hors arborescence restent sous « Autres modules ».

export type DgNavItem = { href: string; label: string; permission: string };

export type DgNavGroup = {
  title: string;
  icon: LucideIcon;
  items: DgNavItem[];
};

export const DG_NAV_GROUPS: DgNavGroup[] = [
  {
    title: "Tableau de bord",
    icon: LayoutDashboard,
    items: [
      { href: "/dg/a-valider", label: "À valider", permission: "direction:cockpit" },
      { href: "/dg/alertes", label: "Alertes", permission: "direction:cockpit" },
      {
        href: "/direction/cockpit",
        label: "Indicateurs",
        permission: "direction:cockpit",
      },
    ],
  },
  {
    title: "Développement réseau",
    icon: Network,
    items: [
      {
        href: "/echanges?reseau=nouveaux",
        label: "Échanges avec les nouveaux franchisés",
        permission: "exchange:read",
      },
    ],
  },
  {
    title: "Contrats",
    icon: FileText,
    items: [
      {
        href: "/contrats?vue=renouvellements",
        label: "Renouvellements",
        permission: "contract:read",
      },
      { href: "/contrats?vue=avenants", label: "Avenants", permission: "contract:read" },
      {
        href: "/contrats?vue=resiliations",
        label: "Résiliations",
        permission: "contract:read",
      },
    ],
  },
  {
    title: "Ouvertures",
    icon: Rocket,
    items: [
      {
        href: "/developpement/ouvertures/plans",
        label: "Plans architecte et cuisine",
        permission: "opening:read",
      },
      {
        href: "/documents/rubrique/cahier-amenagement",
        label: "Cahier des charges d'aménagement",
        permission: "document:read",
      },
      {
        href: "/animation/visites?type=TECHNIQUE",
        label: "Visites techniques",
        permission: "visit:read",
      },
    ],
  },
  {
    title: "Réseau en exploitation",
    icon: Building,
    items: [
      {
        href: "/reseau/visites-mystere",
        label: "Visites mystère Qualimetrie",
        permission: "network:read",
      },
      {
        href: "/reseau/notes-clients",
        label: "Notes clients",
        permission: "network:read",
      },
      {
        href: "/reseau/alertes-franchises",
        label: "Franchisés en alerte",
        permission: "network:read",
      },
    ],
  },
  {
    title: "Finance",
    icon: Banknote,
    items: [
      {
        href: "/compta/factures?vue=redevances",
        label: "Redevances et avoirs",
        permission: "accounting:read",
      },
      {
        href: "/juridique?type=ACCORD_TRANSACTIONNEL",
        label: "Accords transactionnels",
        permission: "legal:read",
      },
      {
        href: "/compta/factures?vue=impayes",
        label: "Impayés",
        permission: "accounting:read",
      },
    ],
  },
  {
    title: "Juridique",
    icon: Gavel,
    items: [
      {
        href: "/juridique?type=MISE_EN_DEMEURE",
        label: "Mises en demeure",
        permission: "legal:read",
      },
      {
        href: "/juridique?type=PROCEDURE_COLLECTIVE",
        label: "Procédures collectives",
        permission: "legal:read",
      },
      {
        href: "/juridique?vue=ouverts",
        label: "Dossiers ouverts",
        permission: "legal:read",
      },
    ],
  },
  {
    title: "Achats et fournisseurs",
    icon: Truck,
    items: [
      {
        href: "/achats/mercuriale",
        label: "DPS Market et mercuriale",
        permission: "foodcost:read",
      },
      {
        href: "/fournisseurs/dereferencements",
        label: "Déréférencements",
        permission: "supplier:read",
      },
      {
        href: "/fournisseurs/incidents",
        label: "Incidents fournisseurs",
        permission: "supplier:read",
      },
    ],
  },
  {
    title: "Savoir-faire et formation",
    icon: BookOpen,
    items: [
      {
        href: "/documents/rubrique/manuel-savoir-faire",
        label: "Manuel du savoir-faire BIG M",
        permission: "document:read",
      },
      {
        href: "/documents/rubrique/cahier-amenagement",
        label: "Cahier des charges d'aménagement",
        permission: "document:read",
      },
      {
        href: "/animation/formations?public=franchises",
        label: "Formations franchisés",
        permission: "training:read",
      },
    ],
  },
  {
    title: "Outils et digital",
    icon: TabletSmartphone,
    items: [
      { href: "/outils/pos-kds", label: "POS / KDS", permission: "software:read" },
      {
        href: "/outils/checklist-ouverture",
        label: "App checklist d'ouverture",
        permission: "software:read",
      },
      { href: "/outils/fidelite", label: "Fidélité", permission: "software:read" },
      { href: "/outils/menu-boards", label: "Menu boards", permission: "software:read" },
    ],
  },
  {
    title: "Développement BIG M",
    icon: Sprout,
    items: [
      {
        href: "/developpement/sites",
        label: "Sites à l'étude",
        permission: "development:read",
      },
      {
        href: "/developpement/decisions",
        label: "Décisions go / no go",
        permission: "development:read",
      },
    ],
  },
  {
    // Référentiel d'activités du pôle développement (étape 61) : un accès par
    // bloc pour la direction.
    title: "Pôle Développement",
    icon: ListTree,
    items: DEV_REFERENTIAL.map((block, i) => ({
      href: `/developpement/referentiel?bloc=${i + 1}`,
      label: block.title,
      permission: "development:read",
    })),
  },
  {
    // Référentiel du pôle Fournisseurs & livraison (étape 62).
    title: "Fournisseurs & livraison",
    icon: Truck,
    items: APPRO_REFERENTIAL.map((block, i) => ({
      href: `/appro?bloc=${i + 1}`,
      label: block.title,
      permission: "supply:read",
    })),
  },
];

// Entrées du menu général déjà couvertes par l'arborescence : elles ne sont
// pas répétées dans « Autres modules ».
export const DG_COVERED_HREFS = new Set([
  "/direction/cockpit",
  "/echanges",
  "/contrats",
  "/developpement/ouvertures/plans",
  "/developpement/sites",
  "/reseau/visites-mystere",
  "/reseau/notes-clients",
  "/reseau/alertes-franchises",
  "/juridique",
  "/achats/mercuriale",
  "/fournisseurs/dereferencements",
  "/fournisseurs/incidents",
  "/outils/pos-kds",
  "/developpement/referentiel",
  "/appro",
]);
