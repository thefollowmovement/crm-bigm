import {
  ArrowLeftRight,
  BadgePercent,
  Bell,
  CalendarRange,
  ChartLine,
  ListTree,
  SquareUser,
  UserSearch,
  Calculator,
  Receipt,
  Send,
  Briefcase,
  Building2,
  CalendarDays,
  CalendarOff,
  ChefHat,
  Clock,
  DatabaseBackup,
  DraftingCompass,
  PackageX,
  Scale,
  ScanEye,
  Signpost,
  Siren,
  Star,
  TabletSmartphone,
  Tags,
  TriangleAlert,
  Truck,
  GraduationCap,
  Handshake,
  IdCard,
  KeyRound,
  Mail,
  Megaphone,
  MonitorSmartphone,
  Rocket,
  ShoppingCart,
  ClipboardCheck,
  Contact,
  FileText,
  FolderOpen,
  Gauge,
  Landmark,
  LayoutDashboard,
  ListChecks,
  MapPin,
  MessagesSquare,
  Package,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Ticket,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  // Permission requise pour voir l'entrée (matrice de l'étape 4).
  // null = visible de tout utilisateur connecté.
  permission: string | null;
  // Pastille de compteur (étape 54) : la valeur est calculée côté serveur
  // dans le layout et passée à la Sidebar via `badges[href]`.
  hasBadge?: boolean;
};

export type NavSection = { title: string | null; items: NavItem[] };

export const NAV_SECTIONS: NavSection[] = [
  {
    title: null,
    items: [
      { href: "/", label: "Tableau de bord", icon: LayoutDashboard, permission: null },
      { href: "/notifications", label: "Notifications", icon: Bell, permission: null },
      {
        href: "/mon-espace",
        label: "Mon espace",
        icon: Clock,
        permission: "self:clock",
      },
      {
        // Portail des clients comptables externes (étape 53).
        href: "/prestataire",
        label: "Espace prestataire",
        icon: Briefcase,
        permission: "provider:portal",
      },
      {
        href: "/mon-compte",
        label: "Mon compte",
        icon: UserCog,
        permission: null,
      },
    ],
  },
  {
    title: "Réseau",
    items: [
      { href: "/boutiques", label: "Boutiques", icon: Building2, permission: "store:read" },
      { href: "/franchises", label: "Franchisés", icon: Users, permission: "franchisee:read" },
      {
        href: "/succursales",
        label: "Succursales",
        icon: Store,
        permission: "branch:read",
      },
      { href: "/contrats", label: "Contrats", icon: FileText, permission: "contract:read" },
      {
        href: "/echanges",
        label: "Échanges franchisés",
        icon: MessagesSquare,
        permission: "exchange:read",
      },
    ],
  },
  {
    // Référentiel d'activités du pôle développement (étape 61).
    title: "Gestion des succursales",
    items: [
      {
        href: "/succursales/performances",
        label: "Performances",
        icon: ChartLine,
        permission: "branch:operate",
      },
      {
        href: "/succursales/recrutement",
        label: "Recrutement",
        icon: UserSearch,
        permission: "branch:team",
      },
      {
        href: "/succursales/planning",
        label: "Plannings & salaires",
        icon: CalendarRange,
        permission: "branch:team",
      },
      {
        href: "/succursales/personnel",
        label: "Personnel",
        icon: SquareUser,
        permission: "branch:team",
      },
    ],
  },
  {
    // Réseau en exploitation (étape 55).
    title: "Qualité réseau",
    items: [
      {
        href: "/reseau/visites-mystere",
        label: "Visites mystère",
        icon: ScanEye,
        permission: "network:read",
      },
      {
        href: "/reseau/notes-clients",
        label: "Notes clients",
        icon: Star,
        permission: "network:read",
      },
      {
        href: "/reseau/alertes-franchises",
        label: "Franchisés en alerte",
        icon: TriangleAlert,
        permission: "network:read",
      },
    ],
  },
  {
    title: "Animation",
    items: [
      {
        href: "/animation/visites",
        label: "Visites & audits",
        icon: ClipboardCheck,
        permission: "visit:read",
      },
      {
        href: "/animation/plans-action",
        label: "Plans d'action",
        icon: ListChecks,
        permission: "actionplan:read",
      },
      {
        href: "/animation/planning",
        label: "Planning",
        icon: CalendarDays,
        permission: "planning:read",
      },
      {
        href: "/animation/animateurs",
        label: "Animateurs",
        icon: Contact,
        permission: "planning:read",
      },
      {
        href: "/animation/formations",
        label: "Formations",
        icon: GraduationCap,
        permission: "training:read",
      },
    ],
  },
  {
    title: "Communication",
    items: [
      {
        href: "/communication",
        label: "Tâches communication",
        icon: Megaphone,
        permission: "commtask:read",
      },
      {
        href: "/operations",
        label: "Promos & lancements",
        icon: BadgePercent,
        permission: "operation:read",
      },
      {
        href: "/partenaires",
        label: "Partenaires",
        icon: Handshake,
        permission: "partner:read",
      },
    ],
  },
  {
    // L'ancien module Finances (factures F-XXXX + CA par canal) a été
    // remplacé par la Comptabilité (journal des pièces) à l'étape 52.
    title: "Achats & Food Cost",
    items: [
      { href: "/achats", label: "Achats DPS", icon: ShoppingCart, permission: "purchase:read" },
      { href: "/foodcost", label: "Food Cost", icon: ChefHat, permission: "foodcost:read" },
      {
        href: "/achats/mercuriale",
        label: "Mercuriale",
        icon: Tags,
        permission: "foodcost:read",
      },
      {
        href: "/fournisseurs/dereferencements",
        label: "Déréférencements",
        icon: PackageX,
        permission: "supplier:read",
      },
      {
        href: "/fournisseurs/incidents",
        label: "Incidents fournisseurs",
        icon: Siren,
        permission: "supplier:read",
      },
    ],
  },
  {
    title: "Comptabilité",
    items: [
      {
        href: "/compta/structures",
        label: "Structures",
        icon: Calculator,
        permission: "accounting:read",
      },
      {
        href: "/compta/factures",
        label: "Journal factures",
        icon: Receipt,
        permission: "accounting:read",
      },
      {
        href: "/compta/transmissions",
        label: "Transmissions",
        icon: Send,
        permission: "transmission:create",
      },
      {
        // Notes de frais des visites validées par la direction (étape 54) —
        // la pastille compte celles qui restent à rembourser.
        href: "/compta/notes-de-frais",
        label: "Notes de frais",
        icon: Wallet,
        permission: "accounting:read",
        hasBadge: true,
      },
    ],
  },
  {
    title: "Développement",
    items: [
      {
        href: "/appro",
        label: "Fournisseurs & livraison",
        icon: Truck,
        permission: "supply:read",
      },
      {
        href: "/developpement/referentiel",
        label: "Référentiel du pôle",
        icon: ListTree,
        permission: "development:read",
      },
      {
        href: "/developpement/ouvertures",
        label: "Ouvertures",
        icon: Rocket,
        permission: "opening:read",
      },
      {
        href: "/developpement/ouvertures/plans",
        label: "Plans architecte & cuisine",
        icon: DraftingCompass,
        permission: "opening:read",
      },
      {
        href: "/developpement/sites",
        label: "Sites à l'étude",
        icon: Signpost,
        permission: "development:read",
      },
      {
        href: "/developpement/prospects",
        label: "Prospects",
        icon: UserPlus,
        permission: "development:read",
      },
      {
        href: "/developpement/locaux",
        label: "Locaux",
        icon: MapPin,
        permission: "development:read",
      },
      {
        href: "/developpement/agents",
        label: "Agents immobiliers",
        icon: Briefcase,
        permission: "development:read",
      },
      {
        href: "/developpement/cessions",
        label: "Cessions",
        icon: ArrowLeftRight,
        permission: "resale:read",
      },
    ],
  },
  {
    title: "Ressources humaines",
    items: [
      {
        href: "/rh/salaries",
        label: "Salariés",
        icon: IdCard,
        permission: "hr:read",
      },
      {
        href: "/rh/conges",
        label: "Congés",
        icon: CalendarOff,
        permission: "hr:read",
      },
    ],
  },
  {
    title: "Organisation",
    items: [
      { href: "/tickets", label: "Tickets", icon: Ticket, permission: "ticket:read" },
      { href: "/documents", label: "Documents", icon: FolderOpen, permission: "document:read" },
      { href: "/juridique", label: "Juridique", icon: Scale, permission: "legal:read" },
      {
        href: "/outils/pos-kds",
        label: "Outils & digital",
        icon: TabletSmartphone,
        permission: "software:read",
      },
    ],
  },
  {
    title: "Direction",
    items: [
      {
        href: "/direction/cockpit",
        label: "Cockpit",
        icon: Gauge,
        permission: "direction:cockpit",
      },
      {
        href: "/direction/finances-cie",
        label: "Finances Big M CIE",
        icon: Landmark,
        permission: "company-finance:read",
      },
    ],
  },
  {
    title: "Administration",
    items: [
      {
        href: "/hq-18b8ba/utilisateurs",
        label: "Utilisateurs",
        icon: Users,
        permission: "user:manage",
      },
      {
        href: "/hq-18b8ba/permissions",
        label: "Droits d'accès",
        icon: SlidersHorizontal,
        permission: "permission:manage",
      },
      {
        href: "/hq-18b8ba/produits",
        label: "Produits & familles",
        icon: Package,
        permission: "product:manage",
      },
      {
        href: "/hq-18b8ba/logiciels",
        label: "Logiciels",
        icon: MonitorSmartphone,
        permission: "software:read",
      },
      {
        href: "/hq-18b8ba/coffre",
        label: "Coffre-fort",
        icon: KeyRound,
        permission: "vault:read",
      },
      {
        href: "/hq-18b8ba/sauvegardes",
        label: "Sauvegardes",
        icon: DatabaseBackup,
        permission: "backup:manage",
      },
      {
        href: "/hq-18b8ba/emails",
        label: "E-mails",
        icon: Mail,
        permission: "email:manage",
      },
      {
        href: "/hq-18b8ba/audit",
        label: "Journal d'audit",
        icon: ShieldCheck,
        permission: "audit:read",
      },
    ],
  },
];
