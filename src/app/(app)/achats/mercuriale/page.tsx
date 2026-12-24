import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { costUnit, unitPrice } from "@/lib/foodcost";
import { packLabel, unitWord } from "@/lib/labels";
import { formatPrice } from "@/lib/price-format";
import { getMercuriale } from "@/services/suppliers.service";
import { listArticles, listSupplyDepots } from "@/services/supply.service";
import { AccessDenied } from "@/components/access-denied";
import { ArticleDialog } from "@/components/article-dialog";
import { MercurialeImport } from "@/components/mercuriale-import";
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

export const metadata: Metadata = { title: "DPS Market et mercuriale" };

const UNIT_LABELS: Record<string, string> = {
  KG: "kg",
  L: "L",
  PIECE: "pièce",
  COLIS: "colis",
};

export default async function MercurialePage() {
  const user = await requireUser();
  if (!can(user, "foodcost:read")) return <AccessDenied />;
  const canImport = can(user, "supply:write") && can(user, "foodcost:write");
  const [lines, depots, articles] = await Promise.all([
    getMercuriale(user),
    canImport ? listSupplyDepots(user) : [],
    canImport ? listArticles(user) : [],
  ]);
  const byId = new Map(articles.map((a) => [a.id, a]));
  const depotList = depots.map((d) => ({ id: d.id, name: d.name }));
  const today = todayParis();
  // Sans tarif, un article n'aurait aucune ligne : on le montre quand même
  // pour pouvoir le compléter.
  const priced = new Set(lines.map((l) => l.ingredientId));
  const unpriced = articles.filter((a) => !priced.has(a.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title="DPS Market et mercuriale"
        description="Tarifs en vigueur par dépôt, avec l'évolution depuis le tarif précédent."
      >
        <Button asChild variant="outline">
          <a href="/api/achats/mercuriale-export" download>
            <Download /> Exporter (Excel)
          </a>
        </Button>
        {canImport ? <MercurialeImport depots={depots} /> : null}
      </PageHeader>
      <MercurialeTabs active="mercuriale" />
      <div className="rounded-xl border bg-card">
        <Table data-testid="mercuriale-table">
          <TableHeader>
            <TableRow>
              <TableHead>Ingrédient</TableHead>
              <TableHead>Dépôt</TableHead>
              <TableHead className="text-right">Tarif</TableHead>
              <TableHead>Contenu</TableHead>
              <TableHead className="text-right">Prix unitaire</TableHead>
              <TableHead className="text-right">Précédent</TableHead>
              <TableHead>Évolution</TableHead>
              <TableHead>Depuis le</TableHead>
              {canImport ? <TableHead /> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.length === 0 && unpriced.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucun tarif en vigueur.
                </TableCell>
              </TableRow>
            ) : (
              lines.map((line) => (
                <TableRow key={`${line.ingredientId}:${line.depotId}`}>
                  <TableCell className="font-medium">
                    <Link
                      href={`/achats/mercuriale/${line.ingredientId}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {line.ingredient}
                    </Link>
                    <span className="block text-xs font-normal text-muted-foreground">
                      {[line.reference, line.range].filter(Boolean).join(" · ")}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{line.depot}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    {formatPrice(line.price)} € / {UNIT_LABELS[line.unit]}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="text-muted-foreground">
                      {line.packQuantity && line.packUnit
                        ? packLabel(line.packQuantity, line.packUnit)
                        : "—"}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">
                    {costUnit(line) === "COLIS"
                      ? "—"
                      : `${formatPrice(unitPrice(line.price, line))} € / ${unitWord(costUnit(line))}`}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {line.previousPrice ? `${formatPrice(line.previousPrice)} €` : "—"}
                  </TableCell>
                  <TableCell>
                    {line.changePct === null || line.changePct === 0 ? (
                      "—"
                    ) : (
                      <Badge variant={line.changePct > 0 ? "warning" : "success"}>
                        {line.changePct > 0 ? "+" : ""}
                        {String(line.changePct).replace(".", ",")} %
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>{formatDateFr(line.effectiveDate)}</TableCell>
                  {canImport ? (
                    <TableCell className="text-right">
                      {byId.has(line.ingredientId) ? (
                        <ArticleDialog
                          article={byId.get(line.ingredientId)!}
                          depots={depotList}
                          currentPrice={`${formatPrice(line.price)} €`}
                          today={today}
                        />
                      ) : null}
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            )}
            {unpriced.map((article) => (
              <TableRow key={article.id}>
                <TableCell className="font-medium">
                  <Link
                    href={`/achats/mercuriale/${article.id}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {article.name}
                  </Link>
                  <span className="block text-xs font-normal text-muted-foreground">
                    {[article.reference, article.range].filter(Boolean).join(" · ")}
                  </span>
                </TableCell>
                <TableCell colSpan={7} className="text-muted-foreground">
                  Aucun tarif en vigueur
                </TableCell>
                <TableCell className="text-right">
                  <ArticleDialog article={article} depots={depotList} today={today} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
