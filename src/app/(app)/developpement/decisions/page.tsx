import type { Metadata } from "next";
import Link from "next/link";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr } from "@/lib/dates";
import { SITE_DECISION_LABELS } from "@/lib/labels";
import { listSiteDecisions } from "@/services/premises.service";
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

import { reopenSiteAction } from "../sites/actions";

export const metadata: Metadata = { title: "Décisions go / no go" };

export default async function SiteDecisionsPage() {
  const user = await requireUser();
  if (!can(user, "development:read")) return <AccessDenied />;
  const rows = await listSiteDecisions(user);
  const canDecide = can(user, "direction:cockpit");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Décisions go / no go"
        description="Sites tranchés par la direction, du plus récent au plus ancien."
      />
      <ViewTabs
        active="decisions"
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
        <Table data-testid="decisions-table">
          <TableHeader>
            <TableRow>
              <TableHead>Adresse</TableHead>
              <TableHead>Décision</TableHead>
              <TableHead>Le</TableHead>
              <TableHead>Par</TableHead>
              <TableHead>Commentaire</TableHead>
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
                  Aucune décision.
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
                  <TableCell>
                    <Badge variant={row.decision === "GO" ? "success" : "destructive"}>
                      {SITE_DECISION_LABELS[row.decision!]}
                    </Badge>
                  </TableCell>
                  <TableCell>{formatDateFr(row.decisionDate)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.decidedBy
                      ? `${row.decidedBy.firstName} ${row.decidedBy.lastName}`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.decisionComment ?? "—"}
                  </TableCell>
                  {canDecide ? (
                    <TableCell className="text-right">
                      <ActionButton
                        action={reopenSiteAction}
                        hidden={{ id: row.id }}
                        variant="ghost"
                      >
                        Remettre à l&apos;étude
                      </ActionButton>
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
