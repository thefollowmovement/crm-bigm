import { Field, SelectField } from "@/components/form-fields";
import { EMPLOYEE_CONTRACT_TYPE_LABELS } from "@/lib/labels";

type Store = { id: string; code: string; name: string };
type Values = {
  storeId: string | null;
  firstName: string;
  lastName: string;
  position: string;
  email: string | null;
  phone: string | null;
  contractType: string;
  hireDate: string;
  endDate: string | null;
  salaryMonthly: string | null;
};

export function MemberFields({ stores, values }: { stores: Store[]; values?: Values }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <SelectField
        label="Succursale"
        name="storeId"
        options={stores.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }))}
        defaultValue={values?.storeId ?? stores[0]?.id}
      />
      <Field label="Poste" name="position" required defaultValue={values?.position ?? ""} />
      <Field label="Prénom" name="firstName" required defaultValue={values?.firstName ?? ""} />
      <Field label="Nom" name="lastName" required defaultValue={values?.lastName ?? ""} />
      <Field label="E-mail" name="email" type="email" defaultValue={values?.email ?? ""} />
      <Field label="Téléphone" name="phone" defaultValue={values?.phone ?? ""} />
      <SelectField label="Contrat" name="contractType" options={EMPLOYEE_CONTRACT_TYPE_LABELS} defaultValue={values?.contractType ?? "CDI"} />
      <Field label="Salaire mensuel (€)" name="salaryMonthly" inputMode="decimal" defaultValue={values?.salaryMonthly ?? ""} />
      <Field label="Embauché le" name="hireDate" type="date" required defaultValue={values?.hireDate ?? ""} />
      <Field label="Fin de contrat" name="endDate" type="date" defaultValue={values?.endDate ?? ""} />
    </div>
  );
}
