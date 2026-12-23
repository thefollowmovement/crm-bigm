import type { Metadata } from "next";
import { Download, Mail, Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { ActionButton, FormDialog } from "@/components/form-dialog";
import { Field } from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, ViewTabs } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { previousQuarter, quarterOf } from "@/lib/supply";
import { listStatProducts, listStatSuppliers } from "@/services/supply.service";

import { createStatSupplierAction, markStatsSentAction } from "../actions";
import { CheckList } from "../ui";

export const metadata: Metadata = { title: "Statistiques fournisseurs" };

export default async function SupplierStatsPage({
  searchParams,
}: {
  searchParams: Promise<{ trimestre?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "supply:read")) return <AccessDenied />;

  const current = quarterOf(todayParis());
  const quarters = [current];
  while (quarters.length < 4) quarters.push(previousQuarter(quarters.at(-1)!));
  const { trimestre } = await searchParams;
  // Par défaut le dernier trimestre clos : celui qu'on envoie.
  const quarter = quarters.find((q) => q === trimestre) ?? quarters[1];
  const [suppliers, products] = await Promise.all([
    listStatSuppliers(user, quarter),
    listStatProducts(user),
  ]);
  const canWrite = can(user, "supply:write");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Statistiques fournisseurs"
        description="Quantités vendues sur le trimestre, à partir des ventes produits importées."
      >
        {canWrite ? (
          <FormDialog
            action={createStatSupplierAction}
            trigger={
              <>
                <Plus /> Nouveau fournisseur
              </>
            }
            title="Fournisseur à informer"
            testId="new-stat-supplier-button"
            submitLabel="Ajouter"
          >
            <Field label="Nom" name="name" required placeholder="Oasis" />
            <Field label="E-mail" name="email" type="email" />
            <CheckList
              legend="Ses produits"
              name="productIds"
              options={products.map((p) => ({ value: p.id, label: p.name }))}
            />
          </FormDialog>
        ) : null}
      </PageHeader>

      <ViewTabs
        active={quarter}
        tabs={quarters.map((q) => ({
          key: q,
          label: q,
          href: `/appro/statistiques?trimestre=${q}`,
        }))}
      />

      {suppliers.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
          Aucun fournisseur. Ajoutez Oasis, Ezdo… avec leurs produits.
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {suppliers.map((supplier) => (
            <Card key={supplier.id} data-testid={`supplier-${supplier.name}`}>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>{supplier.name}</CardTitle>
                {supplier.sentOn ? (
                  <Badge variant="success">Envoyé le {formatDateFr(supplier.sentOn)}</Badge>
                ) : (
                  <Badge variant="warning">À envoyer</Badge>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                <ul className="divide-y text-sm">
                  {supplier.rows.map((row) => (
                    <li key={row.code} className="flex justify-between py-1.5">
                      <span>{row.name}</span>
                      <span className="tabular-nums">{row.quantity}</span>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-1.5">
                  <Button asChild variant="outline" size="sm">
                    <a
                      href={`/api/appro/stats-export?fournisseur=${supplier.id}&trimestre=${quarter}`}
                    >
                      <Download /> CSV
                    </a>
                  </Button>
                  {supplier.email ? (
                    <Button asChild variant="outline" size="sm">
                      <a
                        href={`mailto:${supplier.email}?subject=${encodeURIComponent(`Statistiques de vente ${quarter} — Big M`)}`}
                      >
                        <Mail /> Écrire
                      </a>
                    </Button>
                  ) : null}
                  {canWrite && !supplier.sentOn ? (
                    <ActionButton
                      action={markStatsSentAction}
                      hidden={{ supplierId: supplier.id, quarter }}
                    >
                      Marquer envoyé
                    </ActionButton>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
