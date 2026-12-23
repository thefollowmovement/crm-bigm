import { Upload } from "lucide-react";

import { importMercurialeAction } from "@/app/(app)/appro/actions";
import { FormDialog } from "@/components/form-dialog";
import { Field, SelectField } from "@/components/form-fields";
import { todayParis } from "@/lib/dates";

export function MercurialeImport({
  depots,
}: {
  depots: { id: string; name: string }[];
}) {
  return (
    <FormDialog
      action={importMercurialeAction}
      trigger={
        <>
          <Upload /> Importer la mercuriale
        </>
      }
      title="Importer la mercuriale DPS"
      description="Fichier Excel ou CSV avec les colonnes Gamme, Code, Produit, Désignation DPS et Prix d'achat HT. Un réimport met à jour les articles et les prix."
      testId="import-mercuriale-button"
      submitLabel="Importer"
    >
      <Field label="Fichier" name="file" type="file" accept=".xlsx,.xls,.xlsb,.csv" required />
      <SelectField
        label="Dépôts concernés"
        name="depotId"
        options={[
          { value: "TOUS", label: "Tous les dépôts" },
          ...depots.map((d) => ({ value: d.id, label: d.name })),
        ]}
      />
      <Field
        label="Prix applicables à partir du"
        name="effectiveDate"
        type="date"
        required
        defaultValue={todayParis()}
      />
    </FormDialog>
  );
}
