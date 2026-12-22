import type { Metadata } from "next";
import Link from "next/link";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatEUR } from "@/lib/money";
import { PREMISES_STATUS_LABELS } from "@/lib/labels";
import { listSitesUnderStudy } from "@/services/premises.service";
import { AccessDenied } from "@/components/access-denied";
import { ActionButton } from "@/components/form-dialog";
import { PageHeader, ViewTabs } from "@/components/view-tabs";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { decideSiteAction } from "./actions";

export const metadata: Metadata = { title: "Sites à l'étude" };

export default async function SitesPage() {
  const user = await requireUser();
  if (!can(user, "development:read")) return <AccessDenied />;
  const rows = await listSitesUnderStudy(user);
  const canDecide = can(user, "direction:cockpit");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sites à l'étude"
        description="Locaux repérés qui attendent une décision go / no go. Les fiches se créent dans la base de locaux."
      >
        <Link href="/developpement/locaux" className="text-sm text-brand hover:underline">
          Base de locaux
        </Link>
      </PageHeader>
      <ViewTabs
        active="etude"
        tabs={[
          { key: "etude", label: "Sites à l'étude", href: "/developpement/sites" },
          {
            key: "decisions",
            label: "Décisions go / no go",
            href: "/developpement/decisions",
          },
        ]}
      />
      <div className="rounded-xl border bg-card">
        <Table data-testid="sites-table">
          <TableHeader>
            <TableRow>
              <TableHead>Adresse</TableHead>
              <TableHead>Surface</TableHead>
              <TableHead className="text-right">Loyer</TableHead>
              <TableHead className="text-right">Droit au bail</TableHead>
              <TableHead>Statut</TableHead>
              {canDecide ? <TableHead /> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canDecide ? 6 : 5}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucun site à l&apos;étude.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link
                      href={`/developpement/locaux/${row.id}`}
                      className="font-medium text-brand hover:underline"
                    >
                      {row.address}, {row.city}
                    </Link>
                  </TableCell>
                  <TableCell>{row.surfaceM2 ? `${row.surfaceM2} m²` : "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.monthlyRent ? formatEUR(row.monthlyRent) : "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.leaseRights ? formatEUR(row.leaseRights) : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {PREMISES_STATUS_LABELS[row.status]}
                    </Badge>
                  </TableCell>
                  {canDecide ? (
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <ActionButton
                          action={decideSiteAction}
                          hidden={{ id: row.id, decision: "GO" }}
                          variant="default"
                          comment="Commentaire"
                        >
                          Go
                        </ActionButton>
                        <ActionButton
                          action={decideSiteAction}
                          hidden={{ id: row.id, decision: "NO_GO" }}
                        >
                          No go
                        </ActionButton>
                      </div>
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
