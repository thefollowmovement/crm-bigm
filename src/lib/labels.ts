// Libellés français des énumérations — source unique pour toute l'UI.

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Administrateur",
  DIRECTION: "Direction",
  COMPTABILITE: "Comptabilité",
  RH: "Ressources humaines",
  ANIMATION: "Animation réseau",
  COMMUNICATION: "Communication",
  DEVELOPPEMENT: "Développement",
  FRANCHISE: "Franchisé",
  SALARIE: "Salarié",
  PRESTATAIRE: "Prestataire externe",
  APPRO: "Fournisseurs & livraison",
};

export const POLE_LABELS: Record<string, string> = {
  DIRECTION: "Direction",
  COMPTABILITE: "Comptabilité",
  RH: "Ressources humaines",
  ANIMATION: "Animation réseau",
  COMMUNICATION: "Communication",
  DEVELOPPEMENT: "Développement",
  APPRO: "Fournisseurs & livraison",
};

export const STORE_TYPE_LABELS: Record<string, string> = {
  FRANCHISE: "Franchise",
  SUCCURSALE: "Succursale",
};

export const STORE_STATUS_LABELS: Record<string, string> = {
  EN_PROJET: "En projet",
  OUVERTE: "Ouverte",
  FERMEE_TEMPORAIREMENT: "Fermée temporairement",
  FERMEE: "Fermée",
};

export const PLATFORM_LABELS: Record<string, string> = {
  UBER_EATS: "Uber Eats",
  DELIVEROO: "Deliveroo",
  JUST_EAT: "Just Eat",
  APPLI_BIG_M: "Appli Big M",
  AUTRE: "Autre",
};

export const CONTRACT_TYPE_LABELS: Record<string, string> = {
  CONTRAT_FRANCHISE: "Contrat de franchise",
  DIP: "DIP",
  AVENANT: "Avenant",
  BAIL: "Bail",
  AUTRE: "Autre",
};

export const CONTRACT_STATUS_LABELS: Record<string, string> = {
  BROUILLON: "Brouillon",
  ACTIF: "Actif",
  EXPIRE: "Expiré",
  RESILIE: "Résilié",
  RENOUVELE: "Renouvelé",
};

export const DOCUMENT_CATEGORY_LABELS: Record<string, string> = {
  JURIDIQUE: "Juridique",
  PROCEDURE: "Procédure",
  RH: "RH",
  COMPTABILITE: "Comptabilité",
  COMMUNICATION: "Communication",
  FORMATION: "Formation",
  MARKETING: "Marketing",
  AUTRE: "Autre",
};

export const EXCHANGE_TYPE_LABELS: Record<string, string> = {
  DEMANDE: "Demande",
  LITIGE: "Litige",
  DECISION: "Décision",
  INFORMATION: "Information",
};

export const EXCHANGE_STATUS_LABELS: Record<string, string> = {
  OUVERT: "Ouvert",
  EN_COURS: "En cours",
  RESOLU: "Résolu",
  CLOS: "Clos",
};

export const TICKET_STATUS_LABELS: Record<string, string> = {
  NOUVEAU: "Nouveau",
  AFFECTE: "Affecté",
  EN_COURS: "En cours",
  EN_ATTENTE: "En attente",
  TERMINE: "Terminé",
  VALIDE: "Validé",
};

export const TICKET_PRIORITY_LABELS: Record<string, string> = {
  BASSE: "Basse",
  NORMALE: "Normale",
  HAUTE: "Haute",
  CRITIQUE: "Critique",
};

export const VISIT_TYPE_LABELS: Record<string, string> = {
  AUDIT: "Audit",
  VISITE_COURTOISIE: "Visite de courtoisie",
  OUVERTURE: "Ouverture",
  FORMATION: "Formation",
  NOUVEAU_PRODUIT: "Nouveau produit",
  INTERVENTION: "Intervention",
  TECHNIQUE: "Visite technique",
};

export const VISIT_STATUS_LABELS: Record<string, string> = {
  BROUILLON: "Brouillon",
  FINALISEE: "Finalisée",
};

export const ACTION_PLAN_STATUS_LABELS: Record<string, string> = {
  A_FAIRE: "À faire",
  EN_COURS: "En cours",
  TERMINE: "Terminé",
  VALIDE: "Validé",
  ANNULE: "Annulé",
};

export const COMM_TASK_TYPE_LABELS: Record<string, string> = {
  DEMANDE: "Demande boutique",
  CREATION: "Création graphique",
  CAMPAGNE: "Campagne",
  VIDEO: "Vidéo",
  RESEAUX_SOCIAUX: "Réseaux sociaux",
  ADS: "Publicité (Ads)",
  AUTRE: "Autre",
};

export const TRAINING_TYPE_LABELS: Record<string, string> = {
  INITIALE: "Formation initiale",
  CONTINUE: "Formation continue",
  OUVERTURE: "Ouverture",
  NOUVEAU_PRODUIT: "Nouveau produit",
  HYGIENE: "Hygiène",
  AUTRE: "Autre",
};

export const TRAINING_STATUS_LABELS: Record<string, string> = {
  PLANIFIEE: "Planifiée",
  REALISEE: "Réalisée",
  VALIDEE: "Validée",
  ANNULEE: "Annulée",
};

export const TRAINING_DOC_KIND_LABELS: Record<string, string> = {
  REMIS: "Document remis",
  SIGNE: "Document signé",
};

export const PLAN_PERIOD_LABELS: Record<string, string> = {
  MATIN: "Matin",
  APRES_MIDI: "Après-midi",
  JOURNEE: "Journée",
};

export const PLAN_ACTIVITY_LABELS: Record<string, string> = {
  VISITE: "Visite",
  AUDIT: "Audit",
  FORMATION: "Formation",
  OUVERTURE: "Ouverture",
  REUNION: "Réunion",
  TRAJET: "Trajet",
  AUTRE: "Autre",
};

export const EMPLOYEE_CONTRACT_TYPE_LABELS: Record<string, string> = {
  CDI: "CDI",
  CDD: "CDD",
  APPRENTISSAGE: "Apprentissage",
  STAGE: "Stage",
  EXTRA: "Extra",
};

export const LEAVE_TYPE_LABELS: Record<string, string> = {
  CONGES_PAYES: "Congés payés",
  SANS_SOLDE: "Sans solde",
  MALADIE: "Maladie",
  FAMILIAL: "Événement familial",
  AUTRE: "Autre",
};

export const LEAVE_STATUS_LABELS: Record<string, string> = {
  DEMANDEE: "Demandée",
  VALIDEE: "Validée",
  REFUSEE: "Refusée",
  ANNULEE: "Annulée",
};

export const OPENING_STEP_TYPE_LABELS: Record<string, string> = {
  DIP: "Remise du DIP",
  CONTRAT: "Signature du contrat",
  TRAVAUX: "Travaux & aménagement",
  FORMATION: "Formation initiale",
  COMMANDES: "Commandes fournisseurs",
  INSTALLATION: "Installation & tests",
  OUVERTURE: "Ouverture",
  SUIVI_J30: "Suivi J+30",
};

export const OPENING_STEP_STATUS_LABELS: Record<string, string> = {
  A_VENIR: "À venir",
  EN_COURS: "En cours",
  TERMINEE: "Terminée",
  BLOQUEE: "Bloquée",
};

export const OPENING_PROJECT_STATUS_LABELS: Record<string, string> = {
  EN_COURS: "En cours",
  TERMINE: "Terminé",
  ABANDONNE: "Abandonné",
};

export const CHECKLIST_STATUS_LABELS: Record<string, string> = {
  A_FAIRE: "À faire",
  EN_ATTENTE: "En attente",
  BLOQUE: "Bloqué",
  TERMINE: "Terminé",
};

export const PROSPECT_STATUS_LABELS: Record<string, string> = {
  NOUVEAU: "Nouveau",
  CONTACTE: "Contacté",
  QUALIFIE: "Qualifié",
  RDV: "RDV réalisé",
  DIP: "DIP remis",
  RECHERCHE_LOCAL: "Recherche de local",
  CONTRAT: "Contrat signé",
  OUVERTURE: "Ouverture",
  ABANDONNE: "Abandonné",
};

export const INTEREST_LEVEL_LABELS: Record<string, string> = {
  FAIBLE: "Faible",
  MOYEN: "Moyen",
  FORT: "Fort",
};

export const PROSPECT_EVENT_TYPE_LABELS: Record<string, string> = {
  APPEL: "Appel",
  EMAIL: "E-mail",
  RDV: "Rendez-vous",
  COURRIER: "Courrier",
  STATUT: "Changement de statut",
  NOTE: "Note",
};

export const PREMISES_STATUS_LABELS: Record<string, string> = {
  DISPONIBLE: "Disponible",
  EN_NEGOCIATION: "En négociation",
  RETENU: "Retenu",
  ECARTE: "Écarté",
};

export const RESALE_WISH_LABELS: Record<string, string> = {
  VENTE_TOTALE: "Vente totale",
  VENTE_PARTIELLE: "Vente partielle",
  RECHERCHE_ASSOCIE: "Recherche d'associé",
};

export const RESALE_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  SUSPENDUE: "Suspendue",
  CONCLUE: "Conclue",
  ANNULEE: "Annulée",
};

export const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  LOYER: "Loyer",
  SALAIRES: "Salaires",
  CHARGES_SOCIALES: "Charges sociales",
  FOURNISSEURS: "Fournisseurs",
  ENERGIE: "Énergie",
  MAINTENANCE: "Maintenance",
  BANQUE: "Frais bancaires",
  IMPOTS: "Impôts & taxes",
  AUTRE: "Autre",
};

export const COMPANY_FLOW_CATEGORY_LABELS: Record<string, string> = {
  DROIT_ENTREE: "Droits d'entrée",
  REDEVANCE: "Redevances",
  REDEVANCE_COMMUNICATION: "Redevances communication",
  PRESTATION: "Prestations & formations",
  AUTRE_ENTREE: "Autres facturations",
  PARTENAIRES: "Partenaires",
  COMMUNICATION: "Communication",
  SALAIRES: "Salariés",
  LOGICIELS: "Logiciels",
  PRESTATAIRES: "Prestataires",
  FRAIS_GENERAUX: "Frais généraux",
  AUTRE_SORTIE: "Autres dépenses",
};

// Libellés des permissions pour /hq-18b8ba/permissions (étape 30), dans l'ordre
// d'ALL_PERMISSIONS (groupées par domaine).
export const PERMISSION_LABELS: Record<string, string> = {
  "store:read": "Boutiques — consulter",
  "store:write": "Boutiques — modifier",
  "store:read_internal_notes": "Boutiques — notes internes",
  "franchisee:read": "Franchisés — consulter",
  "franchisee:write": "Franchisés — modifier",
  "contract:read": "Contrats — consulter",
  "contract:write": "Contrats — modifier",
  "document:read": "Documents — consulter",
  "document:write": "Documents — publier",
  "document:folder": "Documents — gérer les dossiers",
  "exchange:read": "Échanges franchisés — consulter",
  "exchange:write": "Échanges franchisés — participer",
  "revenue:read": "Ventes produits — consulter",
  "revenue:import": "Ventes produits — importer (CSV)",
  "product:manage": "Référentiel produits — gérer",
  "ticket:read": "Tickets — consulter",
  "ticket:write": "Tickets — créer & traiter",
  "visit:read": "Visites & audits — consulter",
  "visit:write": "Visites & audits — réaliser",
  "actionplan:read": "Plans d'action — consulter",
  "actionplan:write": "Plans d'action — gérer",
  "planning:read": "Planning animateurs — consulter",
  "planning:write": "Planning animateurs — modifier",
  "purchase:read": "Achats DPS — consulter",
  "purchase:write": "Achats DPS — saisir",
  "purchase:import": "Achats DPS — importer (CSV)",
  "foodcost:read": "Food Cost — consulter",
  "foodcost:write": "Food Cost — gérer",
  "training:read": "Formations — consulter",
  "training:write": "Formations — gérer",
  "commtask:read": "Tâches communication — consulter",
  "commtask:write": "Tâches communication — traiter",
  "commtask:request": "Tâches communication — demander",
  "partner:read": "Partenaires — consulter",
  "partner:write": "Partenaires — gérer",
  "hr:read": "Dossiers RH — consulter",
  "hr:write": "Dossiers RH — gérer",
  "self:clock": "Mon espace — pointeuse",
  "self:leave": "Mon espace — congés",
  "opening:read": "Ouvertures — consulter",
  "opening:write": "Ouvertures — piloter",
  "opening:checklist": "Ouvertures — checklist de son pôle",
  "development:read": "Prospection — consulter",
  "development:write": "Prospection — gérer",
  "resale:read": "Cessions — consulter",
  "resale:write": "Cessions — gérer",
  "branch:read": "Succursales — rentabilité",
  "branch:write": "Succursales — dépenses",
  "company-finance:read": "Finances Big M CIE — consulter",
  "company-finance:write": "Finances Big M CIE — gérer",
  "direction:cockpit": "Cockpit direction",
  "software:read": "Registre logiciels — consulter",
  "software:write": "Registre logiciels — gérer",
  "vault:read": "Coffre-fort — consulter",
  "vault:write": "Coffre-fort — gérer",
  "user:manage": "Utilisateurs — administrer",
  "user:impersonate": "Se connecter en tant que",
  "permission:manage": "Droits d'accès — administrer",
  "backup:manage": "Sauvegardes de la base — gérer",
  "email:manage": "E-mails — SMTP & modèles de relance",
  "accounting:read": "Comptabilité — consulter",
  "accounting:write": "Comptabilité — gérer",
  "accounting:import": "Comptabilité — importer",
  "transmission:create": "Transmissions — soumettre",
  "transmission:manage": "Transmissions — traiter",
  "audit:read": "Journal d'audit — consulter",
  "legal:read": "Juridique — consulter",
  "legal:write": "Juridique — gérer",
  "network:read": "Réseau en exploitation — consulter",
  "network:write": "Réseau en exploitation — saisir",
  "supplier:read": "Fournisseurs — consulter",
  "supplier:write": "Fournisseurs — gérer",
  "branch:operate": "Succursales — suivi quotidien",
  "branch:team": "Succursales — équipes (salaires, disciplinaire)",
  "operation:read": "Promotions & lancements — consulter",
  "operation:write": "Promotions & lancements — gérer",
  "supply:read": "Fournisseur DPS — consulter",
  "supply:write": "Fournisseur DPS — gérer",
  "delivery:read": "Plateformes de livraison — consulter",
  "delivery:write": "Plateformes de livraison — gérer",
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  CREATE: "Création",
  UPDATE: "Modification",
  DELETE: "Suppression",
  LOGIN: "Connexion",
  LOGIN_FAILED: "Connexion échouée",
  LOGOUT: "Déconnexion",
  DOWNLOAD: "Téléchargement",
  IMPORT: "Import",
  REVEAL: "Révélation de secret",
  IMPERSONATE: "Connexion en tant que",
};

// Notes de frais des visites (étape 54).
export const EXPENSE_CLAIM_STATUS_LABELS: Record<string, string> = {
  DEMANDE: "En attente de validation",
  VALIDEE: "Validée — à rembourser",
  REFUSEE: "Refusée",
  REMBOURSEE: "Remboursée",
};

export const ACCT_STRUCTURE_TYPE_LABELS: Record<string, string> = {
  BOUTIQUE: "Boutique",
  TAWILA: "Tawila",
  DPS: "DPS",
  TFM: "TFM",
  FOURNISSEUR: "Fournisseur",
  PARTENAIRE: "Partenaire",
  AUTRE: "Autre",
};

export const ACCT_IMPORT_STATUS_LABELS: Record<string, string> = {
  EN_COURS: "En cours",
  TERMINE: "Terminé",
  ERREUR: "Erreur",
};

export const ACCT_PIECE_TYPE_LABELS: Record<string, string> = {
  FACTURE: "Facture",
  AVOIR: "Avoir",
};

export const ACCT_INVOICE_TYPE_LABELS: Record<string, string> = {
  STANDARD: "Standard",
  RFA: "RFA (ristourne de fin d'année)",
};

export const ACCT_CLASS_LABELS: Record<string, string> = {
  PRODUIT: "7 — Produit",
  CHARGE: "6 — Charge",
};

export const ACCT_SOURCE_LABELS: Record<string, string> = {
  SAISIE: "Saisie manuelle",
  IMPORT_XLSX: "Import xlsx",
  IMPORT_XLS: "Import xls",
  IMPORT_XLSB: "Import xlsb",
  IMPORT_CSV: "Import csv",
  LOGICIEL: "Logiciel externe",
  TRANSMISSION: "Transmission externe validée",
};

export const ACCT_INVOICE_STATUS_LABELS: Record<string, string> = {
  EN_ATTENTE: "En attente",
  PAYEE: "Payée",
  EN_RETARD: "En retard",
  IMPAYEE: "Impayée",
  ANNULEE: "Annulée",
};

export const TRANSMISSION_TYPE_LABELS: Record<string, string> = {
  DEMANDE: "Demande",
  FACTURE: "Facture",
};

export const TRANSMISSION_ORIGIN_LABELS: Record<string, string> = {
  INTERNE: "Interne",
  EXTERNE: "Externe",
};

export const TRANSMISSION_CASE_LABELS: Record<string, string> = {
  FACTURE_INFLUENCEUR: "Facture influenceur",
  FACTURE_TICKET: "Facture liée à un ticket",
  ACHAT_SUCCURSALE: "Achat succursale",
  NOTE_DE_FRAIS: "Note de frais",
  QUITTANCE: "Quittance",
  FACTURE_FOURNISSEUR: "Facture fournisseur externe",
  AUTRE: "Autre",
};

export const TRANSMISSION_STATUS_LABELS: Record<string, string> = {
  EN_ATTENTE: "En attente",
  VALIDEE: "Validée",
  REJETEE: "Rejetée",
  TRAITEE: "Traitée",
};

export const EXTERNAL_CATEGORY_LABELS: Record<string, string> = {
  CLIENT_EXTERNE: "Client externe",
  INFLUENCEUR: "Influenceur",
  FRANCHISE: "Franchisé",
  AUTRE: "Autre",
};

// ── Arborescence du pôle DG (étape 55) ───────────────────────────

export const SITE_DECISION_LABELS: Record<string, string> = {
  GO: "Go",
  NO_GO: "No go",
};

export const DIGITAL_TOOL_LABELS: Record<string, string> = {
  POS_KDS: "POS / KDS",
  CHECKLIST_OUVERTURE: "App checklist d'ouverture",
  FIDELITE: "Fidélité",
  MENU_BOARDS: "Menu boards",
};

export const STORE_TOOL_STATUS_LABELS: Record<string, string> = {
  NON_EQUIPE: "Non équipée",
  PLANIFIE: "Planifiée",
  EQUIPE: "Équipée",
};

export const OPENING_PLAN_KIND_LABELS: Record<string, string> = {
  ARCHITECTE: "Plan architecte",
  CUISINE: "Plan cuisine",
};

export const REVIEW_STATUS_LABELS: Record<string, string> = {
  A_VALIDER: "À valider",
  VALIDE: "Validé",
  REFUSE: "Refusé",
};

export const RATING_SOURCE_LABELS: Record<string, string> = {
  GOOGLE: "Google",
  UBER_EATS: "Uber Eats",
  DELIVEROO: "Deliveroo",
  JUST_EAT: "Just Eat",
  TRIPADVISOR: "Tripadvisor",
  AUTRE: "Autre",
};

export const LEGAL_CASE_TYPE_LABELS: Record<string, string> = {
  MISE_EN_DEMEURE: "Mise en demeure",
  PROCEDURE_COLLECTIVE: "Procédure collective",
  ACCORD_TRANSACTIONNEL: "Accord transactionnel",
  CONTENTIEUX: "Contentieux",
  AUTRE: "Autre",
};

export const LEGAL_CASE_STATUS_LABELS: Record<string, string> = {
  A_VALIDER: "À valider",
  OUVERT: "Ouvert",
  EN_COURS: "En cours",
  CLOS: "Clos",
};

export const INCIDENT_CATEGORY_LABELS: Record<string, string> = {
  QUALITE: "Qualité",
  LIVRAISON: "Livraison",
  RUPTURE: "Rupture",
  PRIX: "Prix",
  AUTRE: "Autre",
};

export const INCIDENT_SEVERITY_LABELS: Record<string, string> = {
  MINEURE: "Mineure",
  MAJEURE: "Majeure",
  CRITIQUE: "Critique",
};

export const INCIDENT_STATUS_LABELS: Record<string, string> = {
  OUVERT: "Ouvert",
  EN_COURS: "En cours",
  RESOLU: "Résolu",
};

// Pôle Développement (étapes 60-61).
export const PREMISES_SOURCE_LABELS: Record<string, string> = {
  AGENT: "Agent immobilier",
  FONCIERE: "Foncière",
  ANNONCE: "Annonce",
  RESEAU: "Réseau",
  AUTRE: "Autre",
};
export const LEASE_STAGE_LABELS: Record<string, string> = {
  LOI: "LOI",
  NEGOCIATION: "Négociation",
  SIGNE: "Bail signé",
  ABANDONNE: "Abandonné",
};
export const FINANCING_STATUS_LABELS: Record<string, string> = {
  A_ETUDIER: "À étudier",
  EN_COURS: "En cours",
  ACCORD: "Accord obtenu",
  REFUS: "Refusé",
};
export const OPERATION_KIND_LABELS: Record<string, string> = {
  PROMOTION: "Produit promotionnel",
  STRATEGIE: "Stratégie promotionnelle",
  NOUVEAU_PRODUIT: "Nouveau produit",
};
export const OPERATION_CHANNEL_LABELS: Record<string, string> = {
  SUR_PLACE: "Sur place",
  PLATEFORME: "Plateformes",
  BORNE: "Bornes",
};
export const JOB_OPENING_STATUS_LABELS: Record<string, string> = {
  OUVERT: "Ouvert",
  POURVU: "Pourvu",
  ANNULE: "Annulé",
};
export const JOB_CANDIDATE_STATUS_LABELS: Record<string, string> = {
  RECU: "Candidature reçue",
  ENTRETIEN: "Entretien",
  RETENU: "Retenu",
  REFUSE: "Refusé",
};
export const DISCIPLINARY_TYPE_LABELS: Record<string, string> = {
  ENTRETIEN: "Entretien",
  AVERTISSEMENT: "Avertissement",
  BLAME: "Blâme",
  MISE_A_PIED: "Mise à pied",
  LICENCIEMENT: "Licenciement",
  AUTRE: "Autre",
};

// ── Pôle Fournisseurs & livraison (étape 62) ─────────────────────

export const SUPPLY_CATEGORY_LABELS: Record<string, string> = {
  ALIMENTAIRE: "Alimentaire",
  SAUCE: "Sauces",
  EMBALLAGE: "Emballages",
  JOUET: "Jouets",
  MERCH: "Concept store",
  AUTRE: "Autre",
};

export const SUPPLY_ORDER_KIND_LABELS: Record<string, string> = {
  COMMANDE: "Commande à DPS",
  DISPATCH: "Dispatch vers un dépôt",
};

export const SUPPLY_ORDER_STATUS_LABELS: Record<string, string> = {
  COMMANDEE: "Commandée",
  CONFIRMEE: "Confirmée",
  EXPEDIEE: "Expédiée",
  LIVREE: "Livrée",
  ANNULEE: "Annulée",
};

export const PACKAGING_STATUS_LABELS: Record<string, string> = {
  IDEE: "Idée",
  EN_TEST: "En test",
  VALIDE: "Validé",
  DEPLOYE: "Déployé",
  ABANDONNE: "Abandonné",
};

export const CAMPAIGN_TYPE_LABELS: Record<string, string> = {
  JOUETS: "Jouets menu enfants",
  MERCH: "Concept store",
};

export const CAMPAIGN_STATUS_LABELS: Record<string, string> = {
  A_COMMANDER: "À commander",
  COMMANDE: "Commandé",
  CONDITIONNE: "Conditionné",
  REPARTI: "Réparti",
  TERMINE: "Terminé",
};

export const FOLLOW_UP_TYPE_LABELS: Record<string, string> = {
  VISITE_CENTRALE: "Visite à la centrale",
  REUNION_DPS: "Réunion DPS",
  ECHANGE_DEPOT: "Échange avec un dépôt",
  POINT_UBER_EATS: "Point Uber Eats",
  POINT_SAVOUR: "Point Savour",
  AUTRE: "Autre",
};

export const PLATFORM_STATUS_LABELS: Record<string, string> = {
  EN_ATTENTE: "En attente",
  ACTIF: "Actif",
  SUSPENDU: "Suspendu",
};

export const AGREEMENT_STATUS_LABELS: Record<string, string> = {
  NEGOCIATION: "En négociation",
  ACTIF: "En vigueur",
  TERMINE: "Terminé",
};

export const PLATFORM_INCIDENT_TYPE_LABELS: Record<string, string> = {
  STORE_FERME: "Restaurant fermé",
  MAUVAISE_NOTE: "Mauvaise note",
  RECLAMATION: "Réclamation",
  REMBOURSEMENT: "Remboursement",
  AUTRE: "Autre",
};

export const APP_REQUEST_TYPE_LABELS: Record<string, string> = {
  BUG: "Bug",
  EVOLUTION: "Évolution",
};

export const APP_REQUEST_STATUS_LABELS: Record<string, string> = {
  A_TRANSMETTRE: "À transmettre",
  TRANSMIS: "Transmis au prestataire",
  EN_COURS: "En cours",
  LIVRE: "Livré",
};

export const APP_REQUEST_PRIORITY_LABELS: Record<string, string> = {
  BASSE: "Basse",
  NORMALE: "Normale",
  HAUTE: "Haute",
};

const PACK_UNIT_WORDS: Record<string, string> = {
  PIECE: "pièce",
  KG: "kg",
  L: "L",
  COLIS: "colis",
};

export const unitWord = (unit: string) => PACK_UNIT_WORDS[unit] ?? unit;

// « colis de 200 pièces », « colis de 1,5 kg ».
export function packLabel(quantity: string, unit: string): string {
  const count = quantity.replace(/\.?0+$/, "").replace(".", ",");
  const word = unit === "PIECE" && Number(quantity) > 1 ? "pièces" : unitWord(unit);
  return `colis de ${count} ${word}`;
}
