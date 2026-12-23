import type { Metadata } from "next";
import Link from "next/link";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { PREMISES_STATUS_LABELS } from "@/lib/labels";
import { listAgents } from "@/services/prospects.service";
import { listPremises } from "@/services/premises.service";
import { siteScore } from "@/lib/site-study";
import { AccessDenied } from "@/components/access-denied";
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

import { CreatePremisesDialog } from "./premises-components";
import { DEFAULT_COLUMNS, SITE_VIEWS } from "./views";

export const metadata: Metadata = { title: "Locaux" };

export default async function PremisesListPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "development:read")) return <AccessDenied />;

  const { vue } = await searchParams;
  const key = vue && Object.hasOwn(SITE_VIEWS, vue) ? vue : null;
  const view = key ? SITE_VIEWS[key] : null;
  const columns = view?.columns ?? DEFAULT_COLUMNS;

  const canWrite = can(user, "development:write");
  const [all, agents] = await Promise.all([
    listPremises(user),
    canWrite ? listAgents(user) : Promise.resolve([]),
  ]);
  // Scoring : les meilleurs emplacements en tête.
  const rows =
    key === "scoring"
      ? [...all].sort(
          (a, b) => (siteScore(b).score ?? -1) - (siteScore(a).score ?? -1)
        )
      : all;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Base de locaux"
        description={
          view?.description ??
          "Locaux commerciaux repérés pour les implantations."
        }
      >
        {canWrite ? (
          <CreatePremisesDialog
            agents={agents.map((a) => ({ id: a.id, label: a.name }))}
          />
        ) : null}
      </PageHeader>

      <ViewTabs
        active={key ?? "tous"}
        tabs={[
          { key: "tous", label: "Tous", href: "/developpement/locaux" },
          ...Object.entries(SITE_VIEWS).map(([k, v]) => ({
            key: k,
            label: v.label,
            href: `/developpement/locaux?vue=${k}`,
          })),
        ]}
      />

      <div className="rounded-xl border bg-card">
        <Table data-testid="premises-table">
          <TableHeader>
            <TableRow>
              <TableHead>Adresse</TableHead>
              <TableHead>Ville</TableHead>
              {columns.map((c) => (
                <TableHead key={c.head}>{c.head}</TableHead>
              ))}
              <TableHead>Statut</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length + 3}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucun local.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link
                      href={`/developpement/locaux/${p.id}${view ? `?onglet=${view.tab}` : ""}`}
                      className="font-medium underline-offset-2 hover:underline"
                    >
                      {p.address}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.city}</TableCell>
                  {columns.map((c) => (
                    <TableCell key={c.head}>{c.cell(p)}</TableCell>
                  ))}
                  <TableCell>
                    <Badge
                      variant={
                        p.status === "DISPONIBLE"
                          ? "success"
                          : p.status === "ECARTE"
                            ? "outline"
                            : "secondary"
                      }
                    >
                      {PREMISES_STATUS_LABELS[p.status]}
                    </Badge>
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
