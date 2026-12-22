import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr } from "@/lib/dates";
import {
  DIGITAL_TOOL_LABELS,
  STORE_TOOL_STATUS_LABELS,
} from "@/lib/labels";
import { getToolBoard } from "@/services/digital-tools.service";
import { AccessDenied } from "@/components/access-denied";
import { Field, SelectField, TextareaField } from "@/components/form-fields";
import { FormDialog } from "@/components/form-dialog";
import { PageHeader, ViewTabs } from "@/components/view-tabs";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { setStoreToolAction } from "../actions";
import { TOOL_SLUGS } from "../slugs";

export const metadata: Metadata = { title: "Outils et digital" };

export default async function ToolPage({
  params,
}: {
  params: Promise<{ outil: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "software:read")) return <AccessDenied />;
  const { outil } = await params;
  const tool = TOOL_SLUGS[outil];
  if (!tool) notFound();

  const board = await getToolBoard(user, tool);
  const canWrite = can(user, "software:write");

  return (
    <div className="space-y-6">
      <PageHeader
        title={DIGITAL_TOOL_LABELS[tool]}
        description={`${board.equipped} boutique${board.equipped > 1 ? "s" : ""} équipée${board.equipped > 1 ? "s" : ""} sur ${board.rows.length}, ${board.planned} planifiée${board.planned > 1 ? "s" : ""}.`}
      />
      <ViewTabs
        active={outil}
        tabs={Object.entries(TOOL_SLUGS).map(([slug, value]) => ({
          key: slug,
          label: DIGITAL_TOOL_LABELS[value],
          href: `/outils/${slug}`,
        }))}
      />

      <Card>
        <CardHeader>
          <CardTitle>Logiciels rattachés</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {board.software.length === 0 ? (
            <p className="text-muted-foreground">
              Aucun logiciel rattaché. Choisissez cette rubrique sur une fiche du
              registre des logiciels.
            </p>
          ) : (
            <ul className="space-y-1">
              {board.software.map((sw) => (
                <li key={sw.id}>
                  <span className="font-medium">{sw.name}</span>
                  {sw.purpose ? ` — ${sw.purpose}` : ""}
                  {sw.url ? (
                    <>
                      {" · "}
                      <a
                        href={sw.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-brand hover:underline"
                      >
                        Ouvrir
                      </a>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-4 pt-1">
            <Link href="/hq-18b8ba/logiciels" className="text-brand hover:underline">
              Registre des logiciels
            </Link>
            {tool === "CHECKLIST_OUVERTURE" && can(user, "opening:read") ? (
              <Link
                href="/developpement/ouvertures"
                className="text-brand hover:underline"
              >
                Checklists des ouvertures en cours
              </Link>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="rounded-xl border bg-card">
        <Table data-testid="tool-table">
          <TableHeader>
            <TableRow>
              <TableHead>Boutique</TableHead>
              <TableHead>Déploiement</TableHead>
              <TableHead>Fournisseur</TableHead>
              <TableHead>Installé le</TableHead>
              <TableHead>Notes</TableHead>
              {canWrite ? <TableHead /> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {board.rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canWrite ? 6 : 5}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucune boutique.
                </TableCell>
              </TableRow>
            ) : (
              board.rows.map((row) => (
                <TableRow key={row.store.id} data-testid={`tool-row-${row.store.code}`}>
                  <TableCell className="font-medium">
                    {row.store.code} — {row.store.name}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.status === "EQUIPE"
                          ? "success"
                          : row.status === "PLANIFIE"
                            ? "warning"
                            : "outline"
                      }
                    >
                      {STORE_TOOL_STATUS_LABELS[row.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.provider ?? "—"}
                  </TableCell>
                  <TableCell>{formatDateFr(row.installedOn)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.notes ?? "—"}
                  </TableCell>
                  {canWrite ? (
                    <TableCell className="text-right">
                      <FormDialog
                        action={setStoreToolAction}
                        title={`${DIGITAL_TOOL_LABELS[tool]} — ${row.store.code}`}
                        hidden={{ storeId: row.store.id, tool }}
                        variant="outline"
                        size="sm"
                        trigger="Modifier"
                      >
                        <SelectField
                          label="Déploiement"
                          name="status"
                          defaultValue={row.status}
                          options={STORE_TOOL_STATUS_LABELS}
                        />
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field
                            label="Fournisseur"
                            name="provider"
                            defaultValue={row.provider ?? ""}
                          />
                          <Field
                            label="Installé le"
                            name="installedOn"
                            type="date"
                            defaultValue={row.installedOn ?? ""}
                          />
                        </div>
                        <TextareaField
                          label="Notes"
                          name="notes"
                          rows={2}
                          defaultValue={row.notes ?? ""}
                        />
                      </FormDialog>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
