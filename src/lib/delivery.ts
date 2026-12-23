// Règles PURES des plateformes de livraison (étape 62).

export const DELIVERY_CHANNELS = ["UBER_EATS", "DELIVEROO", "APPLI_BIG_M"] as const;
export type DeliveryChannel = (typeof DELIVERY_CHANNELS)[number];

export type PlatformStatus = "EN_ATTENTE" | "ACTIF" | "SUSPENDU";

// Un compte actif est ACTIF ; inactif, il est « en attente » ou « suspendu ».
export function platformStatus(account: {
  isActive: boolean;
  status: PlatformStatus | null;
}): PlatformStatus {
  if (account.isActive) return "ACTIF";
  return account.status === "EN_ATTENTE" ? "EN_ATTENTE" : "SUSPENDU";
}

export type ChannelListing = {
  platform: string;
  price: string | null;
  isListed: boolean;
  photoOk: boolean;
};

// Incohérences d'un produit entre les trois canaux. Un produit jamais
// renseigné n'en a aucune : il n'est simplement pas suivi.
export function listingIssues(listings: ChannelListing[]): string[] {
  if (listings.length === 0) return [];
  const listed = listings.filter((l) => l.isListed);
  if (listed.length === 0) return [];
  const issues: string[] = [];
  if (listed.length < DELIVERY_CHANNELS.length) issues.push("Absent d'un canal");
  if (new Set(listed.flatMap((l) => (l.price === null ? [] : [l.price]))).size > 1) {
    issues.push("Prix différents");
  }
  if (listed.some((l) => l.price === null)) issues.push("Prix manquant");
  if (listed.some((l) => !l.photoOk)) issues.push("Photo à mettre à jour");
  return issues;
}
