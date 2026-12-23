import type { Metadata } from "next";
import Link from "next/link";

import { AccessDenied } from "@/components/access-denied";
import { ActionButton, ActionForm } from "@/components/form-dialog";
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
import { PageHeader } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { addDaysIso, formatDateFr, startOfWeekIso, todayParis } from "@/lib/dates";
import { addAmounts, formatEUR, toCents } from "@/lib/money";
import { formatHours } from "@/lib/shifts";
import {
  getPerformances,
  listSuccursales,
} from "@/services/branch-stats.service";
import { getWeekPlanning } from "@/services/branch-team.service";

import { addShiftAction, removeShiftAction } from "./actions";

export const metadata: Metadata = { title: "Plannings des succursales" };

const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export default async function BranchPlanningPage({
  searchParams,
}: {
  searchParams: Promise<{ boutique?: string; semaine?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "branch:team")) return <AccessDenied />;

  const params = await searchParams;
  const stores = await listSuccursales(user);
  if (stores.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Plannings & masse salariale" />
        <p className="text-sm text-muted-foreground">
          Aucune succursale : créez une boutique de type « Succursale » dans Boutiques.
        </p>
      </div>
    );
  }
  const store = stores.find((s) => s.id === params.boutique) ?? stores[0];
  const today = todayParis();
  const weekStart = startOfWeekIso(
    /^\d{4}-\d{2}-\d{2}$/.test(params.semaine ?? "") ? params.semaine! : today
  );
  const days = DAYS.map((label, i) => ({ label, date: addDaysIso(weekStart, i) }));
  const planning = await getWeekPlanning(user, store.id, weekStart);
  const totalMinutes = planning.team.reduce((sum, e) => sum + e.minutes, 0);

  // Masse salariale rapportée au CA saisi sur les 30 derniers jours.
  const perf = can(user, "branch:operate")
    ? await getPerformances(user, {
        period: "jour",
        from: addDaysIso(today, -29),
        to: today,
        storeId: store.id,
      })
    : [];
  const revenue = addAmounts(...perf.map((r) => r.revenue));
  const ratio =
    toCents(revenue) > 0
      ? Math.round((toCents(planning.payroll) * 1000) / toCents(revenue)) / 10
      : null;

  const link = (week: string) =>
    `/succursales/planning?boutique=${store.id}&semaine=${week}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Plannings & masse salariale"
        description={`Semaine du ${formatDateFr(weekStart)} — ${store.code} ${store.name}`}
      >
        <Link href={link(addDaysIso(weekStart, -7))} className="rounded-full border px-3 py-1.5 text-sm">
          ← Semaine précédente
        </Link>
        <Link href={link(addDaysIso(weekStart, 7))} className="rounded-full border px-3 py-1.5 text-sm">
          Semaine suivante →
        </Link>
      </PageHeader>

      {stores.length > 1 ? (
        <form className="flex items-end gap-2">
          <input type="hidden" name="semaine" value={weekStart} />
          <SelectField
            label="Succursale"
            name="boutique"
            options={stores.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }))}
            defaultValue={store.id}
          />
          <button type="submit" className="h-9 rounded-full border px-4 text-sm">
            Voir
          </button>
        </form>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3" data-testid="payroll-summary">
        {[
          ["Heures planifiées", formatHours(totalMinutes)],
          [
            "Masse salariale mensuelle",
            `${formatEUR(planning.payroll)}${planning.missingSalaries ? ` (${planning.missingSalaries} salaire(s) manquant(s))` : ""}`,
          ],
          [
            "Part du CA (30 jours saisis)",
            ratio === null ? "—" : `${String(ratio).replace(".", ",")} %`,
          ],
        ].map(([label, value]) => (
          <Card key={label}>
            <CardContent className="py-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-lg font-semibold">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table data-testid="branch-planning">
          <TableHeader>
            <TableRow>
              <TableHead>Salarié</TableHead>
              {days.map((d) => (
                <TableHead key={d.date}>
                  {d.label} {d.date.slice(8)}/{d.date.slice(5, 7)}
                </TableHead>
              ))}
              <TableHead>Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {planning.team.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                  Aucun salarié actif dans cette succursale.
                </TableCell>
              </TableRow>
            ) : (
              planning.team.map((employee) => (
                <TableRow key={employee.id}>
                  <TableCell className="font-medium">
                    {employee.firstName} {employee.lastName}
                  </TableCell>
                  {days.map((d) => (
                    <TableCell key={d.date} className="align-top">
                      {employee.shifts
                        .filter((s) => s.date === d.date)
                        .map((shift) => (
                          <ActionButton
                            key={shift.id}
                            action={removeShiftAction}
                            hidden={{ shiftId: shift.id }}
                            variant="ghost"
                            ariaLabel={`Retirer le créneau ${shift.startTime}-${shift.endTime} de ${employee.firstName} ${employee.lastName}`}
                          >
                            {shift.startTime}–{shift.endTime} ✕
                          </ActionButton>
                        ))}
                    </TableCell>
                  ))}
                  <TableCell className="tabular-nums">{formatHours(employee.minutes)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {planning.team.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Ajouter un créneau</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm
              action={addShiftAction}
              className="flex flex-wrap items-end gap-3"
              submitLabel="Ajouter"
              testId="shift-submit"
            >
              <SelectField
                label="Salarié"
                name="employeeId"
                options={planning.team.map((e) => ({ value: e.id, label: `${e.firstName} ${e.lastName}` }))}
              />
              <SelectField
                label="Jour"
                name="date"
                options={days.map((d) => ({ value: d.date, label: `${d.label} ${formatDateFr(d.date)}` }))}
              />
              <Field label="Début" name="startTime" type="time" required />
              <Field label="Fin" name="endTime" type="time" required />
            </ActionForm>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
