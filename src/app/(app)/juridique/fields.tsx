import { Field, SelectField, TextareaField } from "@/components/form-fields";

export type LegalFieldValues = {
  title: string;
  storeId: string | null;
  counterparty: string | null;
  amount: string | null;
  dueDate: string | null;
  description: string | null;
};

export function LegalCaseFields({
  stores,
  values,
}: {
  stores: { id: string; code: string; name: string }[];
  values?: LegalFieldValues;
}) {
  return (
    <>
      <Field label="Objet" name="title" required defaultValue={values?.title ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Boutique concernée"
          name="storeId"
          placeholder="—"
          defaultValue={values?.storeId ?? ""}
          options={stores.map((s) => ({
            value: s.id,
            label: `${s.code} — ${s.name}`,
          }))}
        />
        <Field
          label="Partie adverse / tiers"
          name="counterparty"
          defaultValue={values?.counterparty ?? ""}
        />
        <Field
          label="Montant en jeu (€)"
          name="amount"
          inputMode="decimal"
          defaultValue={values?.amount ?? ""}
        />
        <Field
          label="Prochaine échéance"
          name="dueDate"
          type="date"
          defaultValue={values?.dueDate ?? ""}
        />
      </div>
      <TextareaField
        label="Description"
        name="description"
        defaultValue={values?.description ?? ""}
      />
    </>
  );
}
