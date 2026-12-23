import type { Metadata } from "next";

import { AccessDenied } from "@/components/access-denied";
import { PrintButton } from "@/components/print-button";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/view-tabs";
import { formatMonthFr } from "@/lib/analytics";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { todayParis } from "@/lib/dates";
import { PLATFORM_LABELS } from "@/lib/labels";
import { formatEUR } from "@/lib/money";
import { getApproReporting } from "@/services/appro-reporting.service";

import { DataTable, Stat } from "../ui";

export const metadata: Metadata = { title: "Reporting direction" };

export default async function ReportingPage({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "supply:read")) return <AccessDenied />;

  const { mois } = await searchParams;
  const month =
    mois && /^\d{4}-(0[1-9]|1[0-2])$/.test(mois) ? mois : todayParis().slice(0, 7);
  const report = await getApproReporting(user, month);
  const { dps, delivery } = report;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Reporting direction — ${formatMonthFr(month)}`}
        description="Synthèse DPS et plateformes, à transmettre à la direction."
      >
        <form className="flex items-center gap-1.5 print:hidden">
          <input
            type="month"
            name="mois"
            defaultValue={month}
            aria-label="Mois"
            className="h-9 rounded-full border border-input bg-transparent px-3 text-sm"
          />
          <Button type="submit" variant="outline">
            Afficher
          </Button>
        </form>
        <PrintButton />
      </PageHeader>

      <h2 className="text-lg font-semibold">Fournisseur DPS</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Commandes du mois" value={dps.orders} testId="kpi-orders" />
        <Stat label="Livraisons en retard" value={dps.lateOrders} hint="à ce jour" />
        <Stat
          label="Ruptures en cours"
          value={dps.openStockouts.length}
          hint={`${dps.newStockouts} signalée(s) ce mois`}
          testId="kpi-stockouts"
        />
        <Stat label="Inventaires incomplets" value={dps.lateRounds} hint="échéance dépassée" />
        <Stat label="Visites à la centrale" value={dps.visits} hint="objectif 3 à 4" />
        <Stat label="Réunions DPS" value={dps.meetings} />
      </div>
      {dps.openStockouts.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          Articles en rupture :{" "}
          {dps.openStockouts.map((s) => s.ingredient.name).join(", ")}.
        </p>
      ) : null}

      {delivery ? (
        <>
          <h2 className="text-lg font-semibold">Plateformes de livraison</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Incidents ouverts" value={delivery.openIncidents} hint="à ce jour" />
            <Stat label="Incidents du mois" value={delivery.monthIncidents} />
            <Stat label="Remboursements du mois" value={formatEUR(delivery.refunds)} />
          </div>
          <DataTable
            testId="reporting-platforms"
            head={[
              "Plateforme",
              "Restaurants actifs",
              "Suspendus",
              "CA du mois",
              "Mois précédent",
              "Commandes",
              "Annulations",
            ]}
            count={delivery.platforms.length}
            empty="—"
          >
            {delivery.platforms.map((p) => (
              <TableRow key={p.platform}>
                <TableCell className="font-medium">
                  {PLATFORM_LABELS[p.platform]}
                </TableCell>
                <TableCell>
                  {p.activeStores} / {delivery.stores}
                </TableCell>
                <TableCell>{p.suspendedStores}</TableCell>
                <TableCell className="tabular-nums">
                  {formatEUR(p.current.revenue)}
                </TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {formatEUR(p.previous.revenue)}
                </TableCell>
                <TableCell>{p.current.orders}</TableCell>
                <TableCell>{p.current.cancellations}</TableCell>
              </TableRow>
            ))}
          </DataTable>
        </>
      ) : null}
    </div>
  );
}
