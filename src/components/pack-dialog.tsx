import { setPackAction } from "@/app/(app)/appro/actions";
import { FormDialog } from "@/components/form-dialog";
import { Field, SelectField } from "@/components/form-fields";

// Contenance d'un colis : base du prix unitaire du Food Cost.
export function PackDialog({
  article,
}: {
  article: {
    id: string;
    name: string;
    packQuantity: string | null;
    packUnit: string | null;
  };
}) {
  return (
    <FormDialog
      action={setPackAction}
      trigger="Contenu"
      title={`Contenu d'un colis — ${article.name}`}
      description="Ce que contient un colis acheté. Laissez vide si vous ne le savez pas."
      hidden={{ articleId: article.id }}
      variant="outline"
      size="sm"
    >
      <Field
        label="Quantité par colis"
        name="packQuantity"
        inputMode="decimal"
        defaultValue={article.packQuantity?.replace(/\.?0+$/, "").replace(".", ",") ?? ""}
      />
      <SelectField
        label="Unité"
        name="packUnit"
        options={{ PIECE: "Pièces", KG: "Kilos", L: "Litres" }}
        defaultValue={article.packUnit ?? "PIECE"}
      />
    </FormDialog>
  );
}
