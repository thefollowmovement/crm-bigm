import type { InputHTMLAttributes, ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

// Champs de formulaire libellés (étape 55) : sans état, utilisables depuis un
// server component comme contenu d'un FormDialog.

export const selectClassName =
  "h-9 w-full rounded-xl border border-input bg-transparent px-3 text-sm";

export function Field({
  label,
  name,
  ...props
}: { label: string; name: string } & InputHTMLAttributes<HTMLInputElement>) {
  // Un même champ répété sur la page reçoit son propre `id`.
  const id = props.id ?? `f-${name}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input name={name} {...props} id={id} />
    </div>
  );
}

export function TextareaField({
  label,
  name,
  required,
  defaultValue,
  rows = 3,
}: {
  label: string;
  name: string;
  required?: boolean;
  defaultValue?: string;
  rows?: number;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`f-${name}`}>{label}</Label>
      <Textarea
        id={`f-${name}`}
        name={name}
        rows={rows}
        required={required}
        defaultValue={defaultValue}
      />
    </div>
  );
}

export function SelectField({
  label,
  name,
  options,
  defaultValue,
  required,
  placeholder,
}: {
  label: string;
  name: string;
  options: { value: string; label: ReactNode }[] | Record<string, string>;
  defaultValue?: string;
  required?: boolean;
  // Première option vide (« — » ou « Choisir… »).
  placeholder?: string;
}) {
  const list = Array.isArray(options)
    ? options
    : Object.entries(options).map(([value, text]) => ({ value, label: text }));
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`f-${name}`}>{label}</Label>
      <select
        id={`f-${name}`}
        name={name}
        defaultValue={defaultValue}
        required={required}
        className={selectClassName}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {list.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
