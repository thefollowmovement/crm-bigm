import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateTimeFr } from "@/lib/dates";
import { diffMercuriale } from "@/lib/mercuriale-versions";
import { formatPrice } from "@/lib/price-format";
import { getVersion, snapshotMercuriale } from "@/services/mercuriale.service";
import { AccessDenied } from "@/components/access-denied";
import { MercurialeTabs } from "@/components/mercuriale-tabs";
import { PageHeader } from "@/components/view-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = { title: "Écarts depuis une version" };

export default async function VersionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "foodcost:read")) return <AccessDenied />;
  const { id } = await params;
  const version = /^[0-9a-f-]{36}$/i.test(id) ? await getVersion(user, id) : null;
  if (!version) notFound();
  const diff = diffMercuriale(version.snapshot, await snapshotMercuriale(user));
  const amount = (value: string | null) =>
    value === null ? "—" : `${formatPrice(value)} €`;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Version ${version.number} — ${version.label}`}
        description={`Ce qui a changé entre le ${formatDateTimeFr(version.createdAt)} et aujourd'hui.`}
      >
        <Button asChild variant="outline">
          <a href={`/api/achats/mercuriale-export?version=${version.id}`} download>
            <Download /> Exporter cette version
          </a>
        </Button>
      </PageHeader>
      <MercurialeTabs active="versions" />

      <div className="grid gap-4 md:grid-cols-2">
        {(
          [
            ["Articles ajoutés depuis", diff.added],
            ["Articles retirés depuis", diff.removed],
          ] as const
        ).map(([title, names]) => (
          <div key={title} className="rounded-xl border bg-card p-4">
            <h2 className="font-semibold">
              {title} ({names.length})
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {names.length === 0 ? "Aucun." : names.join(" · ")}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-card">
        <Table data-testid="version-diff">
          <TableHeader>
            <TableRow>
              <TableHead>Article</TableHead>
              <TableHead>Dépôt</TableHead>
              <TableHead className="text-right">Dans la version</TableHead>
              <TableHead className="text-right">Aujourd&apos;hui</TableHead>
              <TableHead>Évolution</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {diff.prices.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucun prix n&apos;a changé.
                </TableCell>
              </TableRow>
            ) : (
              diff.prices.map((p) => (
                <TableRow key={`${p.ingredientId}:${p.depot}`}>
                  <TableCell className="font-medium">
                    <Link
                      href={`/achats/mercuriale/${p.ingredientId}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {p.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.depot}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {amount(p.before)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {amount(p.after)}
                  </TableCell>
                  <TableCell>
                    {p.changePct === null ? (
                      "—"
                    ) : (
                      <Badge variant={p.changePct > 0 ? "warning" : "success"}>
                        {p.changePct > 0 ? "+" : ""}
                        {String(p.changePct).replace(".", ",")} %
                      </Badge>
                    )}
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
