import type { Metadata } from "next";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr } from "@/lib/dates";
import { getMercuriale } from "@/services/suppliers.service";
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

export const metadata: Metadata = { title: "DPS Market et mercuriale" };

const UNIT_LABELS: Record<string, string> = { KG: "kg", L: "L", PIECE: "pièce" };

export default async function MercurialePage() {
  const user = await requireUser();
  if (!can(user, "foodcost:read")) return <AccessDenied />;
  const lines = await getMercuriale(user);

  return (
    <div className="space-y-6">
      <PageHeader
        title="DPS Market et mercuriale"
        description="Tarifs en vigueur par dépôt, avec l'évolution depuis le tarif précédent. Les tarifs se saisissent dans Food Cost."
      />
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
              <TableHead className="text-right">Précédent</TableHead>
              <TableHead>Évolution</TableHead>
              <TableHead>Depuis le</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-10 text-center text-muted-foreground"
                >
                  Aucun tarif en vigueur.
                </TableCell>
              </TableRow>
            ) : (
              lines.map((line) => (
                <TableRow key={`${line.ingredientId}:${line.depotId}`}>
                  <TableCell className="font-medium">{line.ingredient}</TableCell>
                  <TableCell className="text-muted-foreground">{line.depot}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {line.price.replace(".", ",")} € / {UNIT_LABELS[line.unit]}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {line.previousPrice
                      ? `${line.previousPrice.replace(".", ",")} €`
                      : "—"}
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
