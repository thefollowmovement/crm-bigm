import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { ActionButton, FormDialog } from "@/components/form-dialog";
import { Field, SelectField } from "@/components/form-fields";
import { MercurialeImport } from "@/components/mercuriale-import";
import { PackDialog } from "@/components/pack-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { todayParis } from "@/lib/dates";
import { packLabel, SUPPLY_CATEGORY_LABELS } from "@/lib/labels";
import { listArticles, listSupplyDepots } from "@/services/supply.service";

import {
  createArticleAction,
  replaceArticleAction,
  setPriceAction,
  toggleArticleAction,
  updateArticleAction,
} from "../actions";
import { DataTable } from "../ui";

export const metadata: Metadata = { title: "Articles de la mercuriale" };

const UNITS = { COLIS: "Colis", PIECE: "Pièce", KG: "Kilo", L: "Litre" };

export default async function ArticlesPage() {
  const user = await requireUser();
  if (!can(user, "supply:read")) return <AccessDenied />;

  const [articles, depots] = await Promise.all([
    listArticles(user, { includeInactive: true }),
    listSupplyDepots(user),
  ]);
  const canWrite = can(user, "supply:write");
  const canPrice = can(user, "foodcost:write");
  const names = new Map(articles.map((a) => [a.id, a.name]));
  const active = articles.filter((a) => a.isActive);
  const unpacked = active.filter((a) => a.unit === "COLIS" && !a.packQuantity);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Articles de la mercuriale"
        description="Références ajoutées, arrêtées ou remplacées, et leurs prix par dépôt."
      >
        {can(user, "foodcost:read") ? (
          <Button asChild variant="outline">
            <Link href="/achats/mercuriale">Voir les tarifs en vigueur</Link>
          </Button>
        ) : null}
        {canWrite && canPrice ? <MercurialeImport depots={depots} /> : null}
        {canWrite ? (
          <FormDialog
            action={createArticleAction}
            trigger={
              <>
                <Plus /> Nouvel article
              </>
            }
            title="Nouvel article"
            testId="new-article-button"
            submitLabel="Ajouter l'article"
          >
            <Field label="Nom" name="name" required />
            <Field label="Référence DPS" name="reference" />
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Famille" name="category" options={SUPPLY_CATEGORY_LABELS} />
              <SelectField label="Unité" name="unit" options={UNITS} />
            </div>
          </FormDialog>
        ) : null}
      </PageHeader>

      {unpacked.length > 0 ? (
        <p
          className="rounded-xl border bg-card p-4 text-sm"
          data-testid="unpacked-notice"
        >
          {unpacked.length} article(s) sans quantité par colis : leur prix à
          l&apos;unité ne peut pas être calculé pour le Food Cost.
        </p>
      ) : null}

      <DataTable
        testId="articles-table"
        head={["Article", "Référence", "Famille", "Unité", "État", ""]}
        count={articles.length}
        empty="Aucun article."
      >
        {articles.map((article) => (
          <TableRow key={article.id}>
            <TableCell className="font-medium">
              {article.name}
              {article.range ? (
                <span className="block text-xs font-normal text-muted-foreground">
                  {article.range}
                </span>
              ) : null}
            </TableCell>
            <TableCell>{article.reference ?? "—"}</TableCell>
            <TableCell>{SUPPLY_CATEGORY_LABELS[article.category]}</TableCell>
            <TableCell>
              {article.packQuantity && article.packUnit
                ? packLabel(article.packQuantity, article.packUnit).replace(/^c/, "C")
                : UNITS[article.unit]}
            </TableCell>
            <TableCell>
              {article.isActive ? (
                <Badge variant="success">Actif</Badge>
              ) : article.replacedById ? (
                <Badge variant="warning">
                  Remplacé par {names.get(article.replacedById)}
                </Badge>
              ) : (
                <Badge variant="secondary">Arrêté</Badge>
              )}
            </TableCell>
            <TableCell>
              <div className="flex flex-wrap justify-end gap-1.5">
                {canPrice && article.isActive && depots.length > 0 ? (
                  <FormDialog
                    action={setPriceAction}
                    trigger="Prix"
                    title={`Nouveau prix — ${article.name}`}
                    hidden={{ ingredientId: article.id }}
                    variant="outline"
                    size="sm"
                  >
                    <SelectField
                      label="Dépôt"
                      name="depotId"
                      options={depots.map((d) => ({ value: d.id, label: d.name }))}
                    />
                    <Field
                      label="Prix par unité (€)"
                      name="pricePerUnit"
                      inputMode="decimal"
                      required
                    />
                    <Field
                      label="Applicable à partir du"
                      name="effectiveDate"
                      type="date"
                      required
                      defaultValue={todayParis()}
                    />
                  </FormDialog>
                ) : null}
                {canPrice && article.unit === "COLIS" ? (
                  <PackDialog article={article} />
                ) : null}
                {canWrite ? (
                  <>
                    <FormDialog
                      action={updateArticleAction}
                      trigger="Modifier"
                      title={article.name}
                      hidden={{ articleId: article.id }}
                      variant="outline"
                      size="sm"
                    >
                      <Field
                        label="Référence DPS"
                        name="reference"
                        defaultValue={article.reference ?? ""}
                      />
                      <SelectField
                        label="Famille"
                        name="category"
                        options={SUPPLY_CATEGORY_LABELS}
                        defaultValue={article.category}
                      />
                    </FormDialog>
                    {article.isActive ? (
                      <FormDialog
                        action={replaceArticleAction}
                        trigger="Remplacer"
                        title={`Remplacer ${article.name}`}
                        hidden={{ articleId: article.id }}
                        variant="outline"
                        size="sm"
                      >
                        <SelectField
                          label="Par l'article"
                          name="replacementId"
                          options={active
                            .filter((a) => a.id !== article.id)
                            .map((a) => ({ value: a.id, label: a.name }))}
                        />
                      </FormDialog>
                    ) : null}
                    <ActionButton
                      key={String(article.isActive)}
                      action={toggleArticleAction}
                      hidden={{
                        articleId: article.id,
                        active: article.isActive ? "non" : "oui",
                      }}
                    >
                      {article.isActive ? "Arrêter" : "Réactiver"}
                    </ActionButton>
                  </>
                ) : null}
              </div>
            </TableCell>
          </TableRow>
        ))}
      </DataTable>
    </div>
  );
}
