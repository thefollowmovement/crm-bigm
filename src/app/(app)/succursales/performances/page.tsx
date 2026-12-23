import type { Metadata } from "next";

import { AccessDenied } from "@/components/access-denied";
import { ActionForm } from "@/components/form-dialog";
import { Field, SelectField } from "@/components/form-fields";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader, ViewTabs } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { addDaysIso, formatDateFr, startOfWeekIso, todayParis } from "@/lib/dates";
import { addAmounts, formatEUR } from "@/lib/money";
import {
  getPerformances,
  listSuccursales,
} from "@/services/branch-stats.service";

import { saveDailyStatAction } from "./actions";

export const metadata: Metadata = { title: "Performances des succursales" };

export default async function PerformancesPage({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string; boutique?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "branch:operate")) return <AccessDenied />;

  const params = await searchParams;
  const period = params.periode === "semaine" ? "semaine" : "jour";
  const stores = await listSuccursales(user);
  const storeId = stores.some((s) => s.id === params.boutique)
    ? params.boutique!
    : null;
  const today = todayParis();
  // 14 derniers jours, ou 8 dernières semaines.
  const from =
    period === "jour"
      ? addDaysIso(today, -13)
      : addDaysIso(startOfWeekIso(today), -49);
  const rows = await getPerformances(user, { period, from, to: today, storeId });
  const revenue = addAmounts(...rows.map((r) => r.revenue));
  const tickets = rows.reduce((sum, r) => sum + r.tickets, 0);
  const query = storeId ? `&boutique=${storeId}` : "";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performances des succursales"
        description="Suivi opérationnel saisi par le pôle : CA, tickets et panier moyen. Le CA comptable reste celui du journal des factures."
      />

      {stores.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Aucune succursale : créez une boutique de type « Succursale » dans Boutiques.
        </p>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Saisir une journée</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm
              action={saveDailyStatAction}
              className="flex flex-wrap items-end gap-3"
              testId="daily-stat-submit"
            >
              <SelectField
                label="Succursale"
                name="storeId"
                options={stores.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }))}
                defaultValue={storeId ?? stores[0].id}
              />
              <Field label="Jour" name="date" type="date" required max={today} defaultValue={today} />
              <Field label="CA du jour (€)" name="revenue" inputMode="decimal" required />
              <Field label="Tickets" name="tickets" type="number" min={0} required />
            </ActionForm>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <ViewTabs
          active={period}
          tabs={[
            { key: "jour", label: "Par jour", href: `/succursales/performances?periode=jour${query}` },
            { key: "semaine", label: "Par semaine", href: `/succursales/performances?periode=semaine${query}` },
          ]}
        />
        {stores.length > 1 ? (
          <form className="flex items-end gap-2">
            <input type="hidden" name="periode" value={period} />
            <SelectField
              label="Filtrer"
              name="boutique"
              options={stores.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }))}
              defaultValue={storeId ?? ""}
              placeholder="Toutes les succursales"
            />
            <button type="submit" className="h-9 rounded-full border px-4 text-sm">
              Voir
            </button>
          </form>
        ) : null}
      </div>

      <p className="text-sm" data-testid="performances-total">
        Total de la période : <strong>{formatEUR(revenue)}</strong> · {tickets} tickets
      </p>

      <div className="rounded-xl border bg-card">
        <Table data-testid="performances-table">
          <TableHeader>
            <TableRow>
              <TableHead>{period === "jour" ? "Jour" : "Semaine du"}</TableHead>
              <TableHead>Succursale</TableHead>
              {period === "semaine" ? <TableHead>Jours saisis</TableHead> : null}
              <TableHead className="text-right">CA</TableHead>
              <TableHead className="text-right">Tickets</TableHead>
              <TableHead className="text-right">Panier moyen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  Aucune saisie sur la période.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={`${row.periodStart}-${row.storeId}`}>
                  <TableCell>{formatDateFr(row.periodStart)}</TableCell>
                  <TableCell>{row.code} — {row.name}</TableCell>
                  {period === "semaine" ? <TableCell>{row.days}</TableCell> : null}
                  <TableCell className="text-right tabular-nums">{formatEUR(row.revenue)}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.tickets}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.basket ? formatEUR(row.basket) : "—"}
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
