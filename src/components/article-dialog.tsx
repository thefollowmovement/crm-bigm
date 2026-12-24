"use client";

import { saveArticleAction } from "@/app/(app)/appro/actions";
import { FormDialog } from "@/components/form-dialog";
import { Field, SelectField } from "@/components/form-fields";
import { SUPPLY_CATEGORY_LABELS } from "@/lib/labels";

export type EditableArticle = {
  id: string;
  name: string;
  reference: string | null;
  range: string | null;
  supplierLabel: string | null;
  category: string;
  unit: string;
  packQuantity: string | null;
  packUnit: string | null;
};

const UNITS = { COLIS: "Colis", PIECE: "Pièce", KG: "Kilo", L: "Litre" };

// Fiche complète d'un article de la mercuriale. Composant client : les champs
// ne sont créés qu'à l'ouverture (la liste compte des centaines de lignes).
export function ArticleDialog({
  article,
  depots,
  currentPrice,
  today,
}: {
  article: EditableArticle;
  depots: { id: string; name: string }[];
  currentPrice?: string;
  today: string;
}) {
  return (
    <FormDialog
      action={saveArticleAction}
      trigger="Modifier"
      title={article.name}
      hidden={{ articleId: article.id }}
      variant="outline"
      size="sm"
    >
      <Field label="Nom" name="name" required defaultValue={article.name} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Code DPS" name="reference" defaultValue={article.reference ?? ""} />
        <Field label="Gamme" name="range" defaultValue={article.range ?? ""} />
      </div>
      <Field
        label="Désignation DPS"
        name="supplierLabel"
        defaultValue={article.supplierLabel ?? ""}
      />
      <div className="grid grid-cols-2 gap-3">
        <SelectField
          label="Famille"
          name="category"
          options={SUPPLY_CATEGORY_LABELS}
          defaultValue={article.category}
        />
        <SelectField
          label="Unité d'achat"
          name="unit"
          options={UNITS}
          defaultValue={article.unit}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Quantité par colis"
          name="packQuantity"
          inputMode="decimal"
          defaultValue={
            article.packQuantity?.replace(/\.?0+$/, "").replace(".", ",") ?? ""
          }
        />
        <SelectField
          label="Unité du contenu"
          name="packUnit"
          options={{ PIECE: "Pièces", KG: "Kilos", L: "Litres" }}
          defaultValue={article.packUnit ?? "PIECE"}
        />
      </div>
      <Field
        label="Nouveau prix (€)"
        name="price"
        inputMode="decimal"
        placeholder={
          currentPrice ? `Actuel : ${currentPrice} — vide = inchangé` : "Vide = inchangé"
        }
      />
      <div className="grid grid-cols-2 gap-3">
        <SelectField
          label="Dépôts concernés"
          name="depotId"
          options={[
            { value: "TOUS", label: "Tous les dépôts" },
            ...depots.map((d) => ({ value: d.id, label: d.name })),
          ]}
        />
        <Field
          label="Applicable à partir du"
          name="effectiveDate"
          type="date"
          required
          defaultValue={today}
        />
      </div>
    </FormDialog>
  );
}
