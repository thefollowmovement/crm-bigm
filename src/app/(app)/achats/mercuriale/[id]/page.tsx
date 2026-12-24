import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { costUnit, unitPrice } from "@/lib/foodcost";
import { packLabel, SUPPLY_CATEGORY_LABELS, unitWord } from "@/lib/labels";
import { formatPrice } from "@/lib/price-format";
import { getProductSheet } from "@/services/mercuriale.service";
import { listSupplyDepots } from "@/services/supply.service";
import { AccessDenied } from "@/components/access-denied";
import { ArticleDialog } from "@/components/article-dialog";
import { PriceHistoryChart } from "@/components/charts/charts";
import { MercurialeTabs } from "@/components/mercuriale-tabs";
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

export const metadata: Metadata = { title: "Fiche produit" };

export default async function ProductSheetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "foodcost:read")) return <AccessDenied />;
  const { id } = await params;
  const sheet = /^[0-9a-f-]{36}$/i.test(id) ? await getProductSheet(user, id) : null;
  if (!sheet) notFound();
  const { article, history, current, usedIn } = sheet;
  const canWrite = can(user, "supply:write") && can(user, "foodcost:write");
  const depots = canWrite ? await listSupplyDepots(user) : [];
  const today = todayParis();
  const unit = unitWord(article.unit);
  const content = costUnit(article);

  // Un point par date de changement (et aujourd'hui) ; chaque dépôt garde son
  // dernier prix connu jusqu'au suivant.
  const series = [...new Set(history.map((h) => h.depot))].sort((a, b) =>
    a.localeCompare(b, "fr")
  );
  const dates = [...new Set([...history.map((h) => h.effectiveDate), today])].sort();
  const chart = dates.map((date) => {
    const point: { label: string } & Record<string, string> = {
      label: formatDateFr(date),
    };
    series.forEach((depot, i) => {
      const last = history.find((h) => h.depot === depot && h.effectiveDate <= date);
      if (last) point[`s${i}`] = last.price;
    });
    return point;
  });

  const facts: [string, string][] = [
    ["Code DPS", article.reference ?? "—"],
    ["Gamme", article.range ?? "—"],
    ["Désignation DPS", article.supplierLabel ?? "—"],
    ["Famille", SUPPLY_CATEGORY_LABELS[article.category]],
    ["Unité d'achat", unit],
    [
      "Contenu",
      article.packQuantity && article.packUnit
        ? packLabel(article.packQuantity, article.packUnit)
        : "—",
    ],
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={article.name} description="Fiche produit de la mercuriale.">
        {article.isActive ? null : <Badge variant="warning">Arrêté</Badge>}
        {canWrite ? (
          <ArticleDialog
            article={article}
            depots={depots.map((d) => ({ id: d.id, name: d.name }))}
            today={today}
          />
        ) : null}
      </PageHeader>
      <MercurialeTabs active="mercuriale" />

      <dl className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {current.map((c) => (
          <div
            key={c.depotId}
            className="rounded-xl border bg-card p-4"
            data-testid="current-price"
          >
            <div className="text-xs text-muted-foreground">{c.depot}</div>
            <div className="text-2xl font-semibold tabular-nums">
              {formatPrice(c.price)} € <span className="text-sm">/ {unit}</span>
            </div>
            <div className="text-xs text-muted-foreground">
              {content !== article.unit
                ? `${formatPrice(unitPrice(c.price, article))} € / ${unitWord(content)} · `
                : ""}
              depuis le {formatDateFr(c.effectiveDate)}
            </div>
          </div>
        ))}
        {current.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun tarif en vigueur.</p>
        ) : null}
      </div>

      {history.length > 0 ? (
        <div className="rounded-xl border bg-card p-4">
          <h2 className="mb-3 font-semibold">Évolution du prix (par {unit})</h2>
          {new Set(history.map((h) => h.effectiveDate)).size === 1 ? (
            <p className="mb-3 text-sm text-muted-foreground">
              Un seul tarif enregistré : la courbe se dessinera au prochain
              changement de prix.
            </p>
          ) : null}
          <PriceHistoryChart data={chart} series={series} testId="price-chart" />
        </div>
      ) : null}

      <div className="rounded-xl border bg-card">
        <Table data-testid="price-history">
          <TableHeader>
            <TableRow>
              <TableHead>Applicable à partir du</TableHead>
              <TableHead>Dépôt</TableHead>
              <TableHead className="text-right">Tarif</TableHead>
              <TableHead>Évolution</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {history.map((h) => (
              <TableRow key={`${h.depotId}:${h.effectiveDate}`}>
                <TableCell>{formatDateFr(h.effectiveDate)}</TableCell>
                <TableCell className="text-muted-foreground">{h.depot}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPrice(h.price)} €
                </TableCell>
                <TableCell>
                  {!h.changePct ? (
                    "—"
                  ) : (
                    <Badge variant={h.changePct > 0 ? "warning" : "success"}>
                      {h.changePct > 0 ? "+" : ""}
                      {String(h.changePct).replace(".", ",")} %
                    </Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="rounded-xl border bg-card p-4">
        <h2 className="font-semibold">Utilisé dans</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {usedIn.length === 0
            ? "Aucune recette ni menu."
            : usedIn.map((u) => `${u.kind} : ${u.name}`).join(" · ")}
        </p>
      </div>
    </div>
  );
}
