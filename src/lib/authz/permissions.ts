// Matrice unique des permissions par rôle — source de vérité de tout le
// contrôle d'accès. Testée exhaustivement dans tests/unit/permissions.test.ts.
//
// Le rôle FRANCHISE est en plus SCOPÉ : il ne voit que les données de ses
// boutiques (voir scopeToStores dans guards.ts) et jamais les champs internes
// (voir field-visibility.ts).
import type { SessionUser } from "@/lib/auth/session";

export type Permission =
  | "store:read"
  | "store:write"
  | "store:read_internal_notes"
  | "franchisee:read"
  | "franchisee:write"
  | "contract:read"
  | "contract:write"
  | "document:read"
  | "document:write"
  | "document:folder"
  | "exchange:read"
  | "exchange:write"
  | "revenue:read"
  | "revenue:import"
  | "product:manage"
  | "ticket:read"
  | "ticket:write"
  | "visit:read"
  | "visit:write"
  | "actionplan:read"
  | "actionplan:write"
  | "planning:read"
  | "planning:write"
  | "purchase:read"
  | "purchase:write"
  | "purchase:import"
  | "foodcost:read"
  | "foodcost:write"
  | "training:read"
  | "training:write"
  | "commtask:read"
  | "commtask:write"
  | "commtask:request"
  | "partner:read"
  | "partner:write"
  | "hr:read"
  | "hr:write"
  | "self:clock"
  | "self:leave"
  | "opening:read"
  | "opening:write"
  | "opening:checklist"
  | "development:read"
  | "development:write"
  | "resale:read"
  | "resale:write"
  | "branch:read"
  | "branch:write"
  | "company-finance:read"
  | "company-finance:write"
  | "direction:cockpit"
  | "software:read"
  | "software:write"
  | "vault:read"
  | "vault:write"
  | "user:manage"
  | "user:impersonate"
  | "permission:manage"
  | "backup:manage"
  | "email:manage"
  | "accounting:read"
  | "accounting:write"
  | "accounting:import"
  | "transmission:create"
  | "transmission:manage"
  | "provider:portal"
  | "legal:read"
  | "legal:write"
  | "network:read"
  | "network:write"
  | "supplier:read"
  | "supplier:write"
  | "branch:operate"
  | "branch:team"
  | "operation:read"
  | "operation:write"
  // Pôle Fournisseurs & livraison (étape 62).
  | "supply:read"
  | "supply:write"
  | "delivery:read"
  | "delivery:write"
  | "audit:read";

export type Role = SessionUser["role"];

const ALL: readonly Permission[] = [
  "store:read",
  "store:write",
  "store:read_internal_notes",
  "franchisee:read",
  "franchisee:write",
  "contract:read",
  "contract:write",
  "document:read",
  "document:write",
  // Création/gestion des dossiers de la bibliothèque : direction par défaut,
  // délégable à d'autres rôles via /hq-18b8ba/permissions (étape 30).
  "document:folder",
  "exchange:read",
  "exchange:write",
  // Ventes produits (référentiel + stats familles — étape 52 : les anciens
  // droits finance:*/revenue:write ont disparu avec le module Finances).
  "revenue:read",
  "revenue:import",
  "product:manage",
  "ticket:read",
  "ticket:write",
  "visit:read",
  "visit:write",
  "actionplan:read",
  "actionplan:write",
  "planning:read",
  "planning:write",
  "purchase:read",
  "purchase:write",
  "purchase:import",
  "foodcost:read",
  "foodcost:write",
  "training:read",
  "training:write",
  "commtask:read",
  "commtask:write",
  "commtask:request",
  "partner:read",
  "partner:write",
  "hr:read",
  "hr:write",
  "self:clock",
  "self:leave",
  "opening:read",
  "opening:write",
  "opening:checklist",
  "development:read",
  "development:write",
  "resale:read",
  "resale:write",
  "branch:read",
  "branch:write",
  "company-finance:read",
  "company-finance:write",
  "direction:cockpit",
  "software:read",
  "software:write",
  "vault:read",
  "vault:write",
  "user:manage",
  // Sauvegardes de la base : déclenchement manuel, téléchargement, purge.
  "backup:manage",
  // Paramètres SMTP + modèles d'e-mails de relance (étape 43).
  "email:manage",
  // Comptabilité : structures + journal factures/avoirs + imports (étape 46).
  "accounting:read",
  "accounting:write",
  "accounting:import",
  // Transmissions comptables : tout collaborateur/franchisé peut soumettre,
  // la compta (et la direction) traite (étape 48).
  "transmission:create",
  "transmission:manage",
  // Arborescence DG (étape 55) : dossiers juridiques, qualité du réseau en
  // exploitation (visites mystère, notes clients, alertes) et fournisseurs.
  "legal:read",
  "legal:write",
  "network:read",
  "network:write",
  "supplier:read",
  "supplier:write",
  // Pôle Développement (étape 61) : suivi quotidien des succursales, équipes
  // de succursale, promotions et lancements de produits.
  "branch:operate",
  "branch:team",
  "operation:read",
  "operation:write",
  // Pôle Fournisseurs & livraison (étape 62) : DPS et plateformes.
  "supply:read",
  "supply:write",
  "delivery:read",
  "delivery:write",
  "audit:read",
];

// Toutes les permissions existantes (matrice + réservées ADMIN) — sert à
// valider les écrans d'administration des droits.
export const ALL_PERMISSIONS: readonly Permission[] = [
  ...ALL,
  "user:impersonate",
  "permission:manage",
];

export const PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  // L'usurpation d'identité et la gestion des droits sont volontairement hors
  // de ALL : réservées au seul ADMIN, jamais héritées par la DIRECTION.
  ADMIN: new Set(ALL_PERMISSIONS),
  DIRECTION: new Set(ALL),
  COMPTABILITE: new Set([
    "store:read",
    "store:read_internal_notes",
    "franchisee:read",
    "contract:read",
    "document:read",
    "exchange:read",
    "exchange:write",
    "revenue:read",
    "revenue:import",
    "product:manage",
    "ticket:read",
    "ticket:write",
    "visit:read",
    "actionplan:read",
    "planning:read",
    "purchase:read",
    "purchase:write",
    "purchase:import",
    "foodcost:read",
    "training:read",
    "commtask:read",
    "commtask:request",
    "partner:read",
    "opening:read",
    "opening:checklist",
    // Rentabilité des succursales : compta + direction (pas l'animation).
    "branch:read",
    "branch:write",
    // Tableau financier de la tête de réseau : invisible aux autres pôles.
    "company-finance:read",
    "company-finance:write",
    // Référentiel comptable, journal des pièces et imports (étape 46).
    "accounting:read",
    "accounting:write",
    "accounting:import",
    "transmission:create",
    "transmission:manage",
    "software:read",
    // Impayés → mises en demeure : la compta suit les dossiers juridiques.
    "legal:read",
    "legal:write",
    "supplier:read",
  ]),
  RH: new Set([
    "store:read",
    "store:read_internal_notes",
    "document:read",
    "document:write",
    "ticket:read",
    "ticket:write",
    "visit:read",
    "actionplan:read",
    "planning:read",
    "training:read",
    "training:write",
    "commtask:read",
    "commtask:request",
    "partner:read",
    "hr:read",
    "hr:write",
    "self:clock",
    "self:leave",
    "opening:read",
    "opening:checklist",
    "transmission:create",
    "software:read",
    "branch:team",
  ]),
  ANIMATION: new Set([
    "store:read",
    "store:read_internal_notes",
    "franchisee:read",
    "contract:read",
    "document:read",
    "exchange:read",
    "exchange:write",
    "revenue:read",
    "ticket:read",
    "ticket:write",
    "visit:read",
    "visit:write",
    "actionplan:read",
    "actionplan:write",
    "planning:read",
    "planning:write",
    "purchase:read",
    "foodcost:read",
    "training:read",
    "training:write",
    "commtask:read",
    "commtask:request",
    "partner:read",
    "opening:read",
    "opening:checklist",
    "transmission:create",
    "software:read",
    "network:read",
    "network:write",
    "supplier:read",
    "supplier:write",
    "operation:read",
  ]),
  COMMUNICATION: new Set([
    "store:read",
    "document:read",
    "document:write",
    "exchange:read",
    "ticket:read",
    "ticket:write",
    "visit:read",
    "actionplan:read",
    "planning:read",
    "training:read",
    "commtask:read",
    "commtask:write",
    "commtask:request",
    "partner:read",
    "partner:write",
    "opening:read",
    "opening:checklist",
    "transmission:create",
    "software:read",
    "network:read",
    "operation:read",
  ]),
  DEVELOPPEMENT: new Set([
    "store:read",
    "store:read_internal_notes",
    "store:write",
    "franchisee:read",
    "franchisee:write",
    "contract:read",
    "contract:write",
    "document:read",
    "exchange:read",
    "ticket:read",
    "ticket:write",
    "visit:read",
    "actionplan:read",
    "planning:read",
    "training:read",
    "commtask:read",
    "commtask:request",
    "partner:read",
    "opening:read",
    "opening:write",
    "opening:checklist",
    // Prospection et cessions : réservées au pôle (et à la direction).
    "development:read",
    "development:write",
    "resale:read",
    "resale:write",
    "transmission:create",
    "software:read",
    "network:read",
    // Référentiel d'activités du pôle (étape 61) : contrôle de gestion,
    // gestion des succursales et supports de développement.
    "document:write",
    "foodcost:read",
    "foodcost:write",
    // Les fiches techniques portent sur les produits du référentiel.
    "revenue:read",
    "purchase:read",
    "branch:operate",
    "branch:team",
    "operation:read",
    "operation:write",
  ]),
  // Référentiel d'activités du pôle (étape 62) : lien fournisseur DPS,
  // plateformes de livraison, relation franchisés.
  APPRO: new Set([
    "store:read",
    "franchisee:read",
    "document:read",
    "exchange:read",
    "exchange:write",
    "ticket:read",
    "ticket:write",
    "commtask:read",
    "commtask:request",
    "partner:read",
    "opening:read",
    "opening:checklist",
    "transmission:create",
    "software:read",
    "network:read",
    "supplier:read",
    "supplier:write",
    // Dépôts, achats et mercuriale (les tarifs sont ceux du Food Cost).
    "purchase:read",
    "purchase:write",
    "foodcost:read",
    "foodcost:write",
    // Produits du référentiel (menus des plateformes, stats fournisseurs).
    "revenue:read",
    "operation:read",
    "operation:write",
    "supply:read",
    "supply:write",
    "delivery:read",
    "delivery:write",
  ]),
  FRANCHISE: new Set([
    "store:read",
    "contract:read",
    "document:read",
    "exchange:read",
    "exchange:write",
    "actionplan:read",
    "purchase:read",
    "training:read",
    "commtask:read",
    "commtask:request",
    "opening:read",
    // Un franchisé transmet demandes/factures pour SA boutique (étape 48).
    "transmission:create",
  ]),
  // Salarié d'une boutique : pointeuse et congés en self-service, rien d'autre
  // (cdc §12) — pas d'accès aux modules réseau.
  SALARIE: new Set(["self:clock", "self:leave"]),
  // Client comptable externe (étape 53) : uniquement son espace /prestataire
  // (factures de SA structure, dépôts, discussion, tickets vers la compta).
  // provider:portal est volontairement hors de ALL et d'ALL_PERMISSIONS : ni
  // la direction ni la grille /hq-18b8ba/permissions n'y touchent.
  PRESTATAIRE: new Set(["provider:portal"]),
};

// Écarts dynamiques posés par l'admin (/hq-18b8ba/permissions, étape 30) :
// permission → accordée/retirée pour le rôle de l'utilisateur. Chargés dans la
// session par validateSessionToken ; la matrice statique reste la valeur par
// défaut. Le rôle ADMIN est immunisé (aucun verrouillage possible).
export type PermissionOverrideMap = Partial<Record<Permission, boolean>>;

export function can(
  user: Pick<SessionUser, "role"> & {
    permissionOverrides?: PermissionOverrideMap;
  },
  permission: Permission
): boolean {
  const base = PERMISSIONS[user.role].has(permission);
  if (user.role === "ADMIN") return base;
  return user.permissionOverrides?.[permission] ?? base;
}
