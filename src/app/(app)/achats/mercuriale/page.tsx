import type { Metadata } from "next";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr } from "@/lib/dates";
import { costUnit, unitPrice } from "@/lib/foodcost";
import { packLabel, unitWord } from "@/lib/labels";
import { getMercuriale } from "@/services/suppliers.service";
import { listSupplyDepots } from "@/services/supply.service";
import { AccessDenied } from "@/components/access-denied";
import { MercurialeImport } from "@/components/mercuriale-import";
import { PackDialog } from "@/components/pack-dialog";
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

export const metadata: Metadata = { title: "DPS Market et mercuriale" };

const UNIT_LABELS: Record<string, string> = {
  KG: "kg",
  L: "L",
  PIECE: "pièce",
  COLIS: "colis",
};

// "7.6900" → "7,69" (les tarifs gardent jusqu'à 4 décimales).
const price = (value: string) =>
  value.replace(/(\.\d\d)00$/, "$1").replace(".", ",");

export default async function MercurialePage() {
  const user = await requireUser();
  if (!can(user, "foodcost:read")) return <AccessDenied />;
  const canImport = can(user, "supply:write") && can(user, "foodcost:write");
  const [lines, depots] = await Promise.all([
    getMercuriale(user),
    canImport ? listSupplyDepots(user) : [],
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="DPS Market et mercuriale"
        description="Tarifs en vigueur par dépôt, avec l'évolution depuis le tarif précédent."
      >
        {canImport ? <MercurialeImport depots={depots} /> : null}
      </PageHeader>
      <ViewTabs
        active="mercuriale"
        tabs={[
          { key: "mercuriale", label: "Mercuriale", href: "/achats/mercuriale" },
          { key: "achats", label: "Achats DPS", href: "/achats" },
        ]}
      />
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
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucun tarif en vigueur.
                </TableCell>
              </TableRow>
            ) : (
              lines.map((line) => (
                <TableRow key={`${line.ingredientId}:${line.depotId}`}>
                  <TableCell className="font-medium">
                    {line.ingredient}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {[line.reference, line.range].filter(Boolean).join(" · ")}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{line.depot}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {price(line.price)} € / {UNIT_LABELS[line.unit]}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">
                        {line.packQuantity && line.packUnit
                          ? packLabel(line.packQuantity, line.packUnit)
                          : "—"}
                      </span>
                      {canImport && line.unit === "COLIS" ? (
                        <PackDialog
                          article={{
                            id: line.ingredientId,
                            name: line.ingredient,
                            packQuantity: line.packQuantity,
                            packUnit: line.packUnit,
                          }}
                        />
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {costUnit(line) === "COLIS"
                      ? "—"
                      : `${price(unitPrice(line.price, line))} € / ${unitWord(costUnit(line))}`}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {line.previousPrice ? `${price(line.previousPrice)} €` : "—"}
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
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
