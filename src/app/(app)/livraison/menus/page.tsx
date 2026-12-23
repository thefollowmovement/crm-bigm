import type { Metadata } from "next";

import { AccessDenied } from "@/components/access-denied";
import { FormDialog } from "@/components/form-dialog";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader, ViewTabs } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { DELIVERY_CHANNELS, listingIssues } from "@/lib/delivery";
import { PLATFORM_LABELS } from "@/lib/labels";
import { getMenuMatrix } from "@/services/delivery.service";

import { saveListingsAction } from "../actions";
import { DataTable } from "../../appro/ui";

export const metadata: Metadata = { title: "Menus, prix et photos" };

export default async function MenusPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "delivery:read")) return <AccessDenied />;

  const { vue } = await searchParams;
  const onlyIssues = vue === "ecarts";
  const products = await getMenuMatrix(user);
  const rows = products
    .map((p) => ({ ...p, issues: listingIssues(p.listings) }))
    .filter((p) => !onlyIssues || p.issues.length > 0);
  const canWrite = can(user, "delivery:write");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Menus, prix et photos"
        description="Cohérence de chaque produit entre Uber Eats, Deliveroo et l'appli Big M."
      />
      <ViewTabs
        active={onlyIssues ? "ecarts" : "tous"}
        tabs={[
          { key: "tous", label: "Tous les produits", href: "/livraison/menus" },
          { key: "ecarts", label: "À corriger", href: "/livraison/menus?vue=ecarts" },
        ]}
      />
      <DataTable
        testId="menus-table"
        head={[
          "Produit",
          ...DELIVERY_CHANNELS.map((c) => PLATFORM_LABELS[c]),
          "Cohérence",
          "",
        ]}
        count={rows.length}
        empty={onlyIssues ? "Aucun écart." : "Aucun produit dans le référentiel."}
      >
        {rows.map((product) => {
          const listing = (channel: string) =>
            product.listings.find((l) => l.platform === channel);
          return (
            <TableRow key={product.id}>
              <TableCell className="font-medium">
                {product.name}
                <div className="text-xs font-normal text-muted-foreground">
                  {product.family}
                </div>
              </TableCell>
              {DELIVERY_CHANNELS.map((channel) => {
                const entry = listing(channel);
                return (
                  <TableCell key={channel} className="tabular-nums">
                    {!entry || !entry.isListed
                      ? "—"
                      : entry.price
                        ? `${entry.price.replace(".", ",")} €`
                        : "En ligne"}
                  </TableCell>
                );
              })}
              <TableCell>
                {product.listings.length === 0 ? (
                  <span className="text-sm text-muted-foreground">Non renseigné</span>
                ) : product.issues.length === 0 ? (
                  <Badge variant="success">Cohérent</Badge>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {product.issues.map((issue) => (
                      <Badge key={issue} variant="warning">
                        {issue}
                      </Badge>
                    ))}
                  </div>
                )}
              </TableCell>
              <TableCell className="text-right">
                {canWrite ? (
                  <FormDialog
                    action={saveListingsAction}
                    trigger="Modifier"
                    title={product.name}
                    hidden={{ productId: product.id }}
                    variant="outline"
                    size="sm"
                  >
                    {DELIVERY_CHANNELS.map((channel) => {
                      const entry = listing(channel);
                      return (
                        <fieldset key={channel} className="space-y-1.5">
                          <legend className="text-sm font-medium">
                            {PLATFORM_LABELS[channel]}
                          </legend>
                          <div className="flex flex-wrap items-center gap-3 text-sm">
                            <input
                              name={`price:${channel}`}
                              inputMode="decimal"
                              defaultValue={entry?.price?.replace(".", ",") ?? ""}
                              placeholder="Prix €"
                              aria-label={`Prix ${PLATFORM_LABELS[channel]}`}
                              className="h-8 w-24 rounded-full border border-input bg-transparent px-3"
                            />
                            <label className="flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                name={`listed:${channel}`}
                                defaultChecked={entry?.isListed ?? true}
                              />
                              En ligne
                            </label>
                            <label className="flex items-center gap-1.5">
                              <input
                                type="checkbox"
                                name={`photo:${channel}`}
                                defaultChecked={entry?.photoOk ?? false}
                              />
                              Photo à jour
                            </label>
                          </div>
                        </fieldset>
                      );
                    })}
                  </FormDialog>
                ) : null}
              </TableCell>
            </TableRow>
          );
        })}
      </DataTable>
    </div>
  );
}
