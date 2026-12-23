import type { Metadata } from "next";
import { Plus, Upload } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { FormDialog } from "@/components/form-dialog";
import { Field, SelectField } from "@/components/form-fields";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/view-tabs";
import { formatMonthFr } from "@/lib/analytics";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { addDaysIso, monthEndIso, todayParis } from "@/lib/dates";
import { PLATFORM_LABELS } from "@/lib/labels";
import { formatEUR, fromCents, toCents } from "@/lib/money";
import { mondayOf } from "@/lib/supply";
import { getPerformance, listDeliveryStores } from "@/services/delivery.service";

import { importStatsAction, saveStatAction } from "../actions";
import { DataTable, Stat } from "../../appro/ui";

export const metadata: Metadata = { title: "Performances plateformes" };

export default async function PerformancePage({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "delivery:read")) return <AccessDenied />;

  const { mois } = await searchParams;
  const today = todayParis();
  const month =
    mois && /^\d{4}-(0[1-9]|1[0-2])$/.test(mois) ? mois : today.slice(0, 7);
  const [rows, stores] = await Promise.all([
    getPerformance(user, { from: `${month}-01`, to: monthEndIso(month) }),
    listDeliveryStores(user),
  ]);
  const canWrite = can(user, "delivery:write");
  const revenue = fromCents(rows.reduce((s, r) => s + toCents(r.revenue), 0));
  const orders = rows.reduce((s, r) => s + r.orders, 0);
  const cancellations = rows.reduce((s, r) => s + r.cancellations, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performances plateformes"
        description={`${formatMonthFr(month)} — semaines commençant dans le mois.`}
      >
        <form className="flex items-center gap-1.5">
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
        {canWrite ? (
          <>
            <FormDialog
              action={importStatsAction}
              trigger={
                <>
                  <Upload /> Importer
                </>
              }
              title="Importer des performances"
              description="CSV avec les colonnes : boutique (code) ; plateforme ; semaine ; ca ; commandes ; note ; annulations."
              variant="outline"
              submitLabel="Importer"
            >
              <Field label="Fichier CSV" name="file" type="file" accept=".csv" required />
            </FormDialog>
            <FormDialog
              action={saveStatAction}
              trigger={
                <>
                  <Plus /> Saisir une semaine
                </>
              }
              title="Performances d'une semaine"
              testId="new-stat-button"
            >
              <SelectField
                label="Restaurant"
                name="storeId"
                options={stores.map((s) => ({ value: s.id, label: s.name }))}
                placeholder="Choisir…"
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <SelectField
                  label="Plateforme"
                  name="platform"
                  options={{
                    UBER_EATS: "Uber Eats",
                    DELIVEROO: "Deliveroo",
                    APPLI_BIG_M: "Appli Big M",
                  }}
                />
                <Field
                  label="Semaine du"
                  name="weekStart"
                  type="date"
                  required
                  defaultValue={addDaysIso(mondayOf(today), -7)}
                />
                <Field label="Chiffre d'affaires (€)" name="revenue" inputMode="decimal" required />
                <Field label="Commandes" name="orders" inputMode="numeric" required />
                <Field label="Note (sur 5)" name="rating" inputMode="decimal" />
                <Field label="Annulations" name="cancellations" inputMode="numeric" />
              </div>
            </FormDialog>
          </>
        ) : null}
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Chiffre d'affaires" value={formatEUR(revenue)} testId="kpi-revenue" />
        <Stat label="Commandes" value={orders} />
        <Stat label="Annulations" value={cancellations} />
      </div>

      <DataTable
        testId="performance-table"
        head={["Restaurant", "Plateforme", "CA", "Commandes", "Note", "Annulations"]}
        count={rows.length}
        empty="Aucune donnée sur ce mois."
      >
        {rows.map((row) => (
          <TableRow key={`${row.storeId}:${row.platform}`}>
            <TableCell className="font-medium">{row.store}</TableCell>
            <TableCell>{PLATFORM_LABELS[row.platform]}</TableCell>
            <TableCell className="tabular-nums">{formatEUR(row.revenue)}</TableCell>
            <TableCell className="tabular-nums">{row.orders}</TableCell>
            <TableCell className="tabular-nums">
              {row.rating ? row.rating.replace(".", ",") : "—"}
            </TableCell>
            <TableCell className="tabular-nums">{row.cancellations}</TableCell>
          </TableRow>
        ))}
      </DataTable>
    </div>
  );
}
