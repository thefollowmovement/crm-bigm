import type { Metadata } from "next";
import Link from "next/link";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import {
  auditScoreMin,
  customerRatingMin,
  listStoreAlerts,
  mysteryScoreMin,
} from "@/services/network-quality.service";
import { AccessDenied } from "@/components/access-denied";
import { InfoHint } from "@/components/info-hint";
import { PageHeader } from "@/components/view-tabs";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = { title: "Franchisés en alerte" };

export default async function StoreAlertsPage() {
  const user = await requireUser();
  if (!can(user, "network:read")) return <AccessDenied />;
  const rows = await listStoreAlerts(user);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Franchisés en alerte"
        description={
          <>
            {rows.length} boutique{rows.length > 1 ? "s" : ""} franchisée
            {rows.length > 1 ? "s" : ""} à surveiller.
            <InfoHint
              text={`Motifs : impayé, visite mystère sous ${mysteryScoreMin()}/100, note clients sous ${customerRatingMin()}/5, dernier audit sous ${auditScoreMin()} %, dossier juridique ouvert ou plan d'action en retard.`}
            />
          </>
        }
      />

      <div className="rounded-xl border bg-card">
        <Table data-testid="store-alerts-table">
          <TableHeader>
            <TableRow>
              <TableHead>Boutique</TableHead>
              <TableHead>Franchisé</TableHead>
              <TableHead>Motifs</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucun franchisé en alerte.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.storeId}>
                  <TableCell>
                    <Link
                      href={`/boutiques/${row.storeId}`}
                      className="font-medium text-brand hover:underline"
                    >
                      {row.code} — {row.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.franchisee ?? "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      {row.reasons.map((reason) => (
                        <Badge
                          key={reason.kind}
                          variant={
                            reason.kind === "IMPAYE" || reason.kind === "JURIDIQUE"
                              ? "destructive"
                              : "warning"
                          }
                        >
                          {reason.label}
                        </Badge>
                      ))}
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
