import { notFound, redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import {
  SYSTEM_FOLDERS,
  ensureSystemFolder,
  type SystemFolderSlug,
} from "@/services/documents.service";
import { AccessDenied } from "@/components/access-denied";

// Adresse stable d'une rubrique de l'arborescence DG (étape 55) : renvoie vers
// le dossier correspondant de la bibliothèque documentaire.
export default async function SystemFolderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "document:read")) return <AccessDenied />;
  const { slug } = await params;
  if (!Object.hasOwn(SYSTEM_FOLDERS, slug)) notFound();
  const folderId = await ensureSystemFolder(user, slug as SystemFolderSlug);
  // `rubrique` sert au menu à garder l'entrée d'origine active.
  if (folderId) redirect(`/documents?dossier=${folderId}&rubrique=${slug}`);
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold">
        {SYSTEM_FOLDERS[slug as SystemFolderSlug].name}
      </h1>
      <p className="text-sm text-muted-foreground">
        Cette rubrique ne contient pas encore de documents.
      </p>
    </div>
  );
}
