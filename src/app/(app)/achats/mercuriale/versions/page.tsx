import type { Metadata } from "next";
import Link from "next/link";
import { Download, History, Save } from "lucide-react";

import {
  createVersionAction,
  restoreVersionAction,
} from "@/app/(app)/appro/actions";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateTimeFr } from "@/lib/dates";
import { listVersions } from "@/services/mercuriale.service";
import { AccessDenied } from "@/components/access-denied";
import { FormDialog } from "@/components/form-dialog";
import { Field } from "@/components/form-fields";
import { MercurialeTabs } from "@/components/mercuriale-tabs";
import { PageHeader } from "@/components/view-tabs";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = { title: "Versions de la mercuriale" };

export default async function MercurialeVersionsPage() {
  const user = await requireUser();
  if (!can(user, "foodcost:read")) return <AccessDenied />;
  const canWrite = can(user, "supply:write") && can(user, "foodcost:write");
  const versions = await listVersions(user);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Versions de la mercuriale"
        description="Une version est enregistrée avant et après chaque import, ou à votre demande."
      >
        {canWrite ? (
          <FormDialog
            action={createVersionAction}
            trigger={
              <>
                <Save /> Enregistrer une version
              </>
            }
            title="Enregistrer la mercuriale actuelle"
            testId="save-version-button"
          >
            <Field
              label="Nom de la version"
              name="label"
              required
              placeholder="Tarifs de janvier"
            />
          </FormDialog>
        ) : null}
      </PageHeader>
      <MercurialeTabs active="versions" />
      <div className="rounded-xl border bg-card">
        <Table data-testid="versions-table">
          <TableHeader>
            <TableRow>
              <TableHead>Version</TableHead>
              <TableHead>Nom</TableHead>
              <TableHead>Enregistrée le</TableHead>
              <TableHead>Par</TableHead>
              <TableHead className="text-right">Articles</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {versions.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucune version enregistrée.
                </TableCell>
              </TableRow>
            ) : (
              versions.map((v) => (
                <TableRow key={v.id}>
                  <TableCell className="font-medium">V{v.number}</TableCell>
                  <TableCell>{v.label}</TableCell>
                  <TableCell>{formatDateTimeFr(v.createdAt)}</TableCell>
                  <TableCell className="text-muted-foreground">{v.author}</TableCell>
                  <TableCell className="text-right tabular-nums">{v.articles}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/achats/mercuriale/versions/${v.id}`}>
                          <History /> Écarts
                        </Link>
                      </Button>
                      <Button asChild size="sm" variant="outline">
                        <a href={`/api/achats/mercuriale-export?version=${v.id}`} download>
                          <Download /> Excel
                        </a>
                      </Button>
                      {canWrite ? (
                        <FormDialog
                          action={restoreVersionAction}
                          trigger="Rétablir les prix"
                          title={`Rétablir les prix de la version ${v.number}`}
                          description="Les prix de cette version s'appliquent à partir d'aujourd'hui. L'état actuel est d'abord enregistré. Aucun article n'est supprimé ni renommé."
                          hidden={{ versionId: v.id }}
                          submitLabel="Rétablir"
                          variant="outline"
                          size="sm"
                        >
                          {null}
                        </FormDialog>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
