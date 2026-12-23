import type { ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// Briques d'affichage partagées par les écrans du pôle (étape 62).

export function DataTable({
  head,
  empty,
  count,
  testId,
  children,
}: {
  head: ReactNode[];
  empty: string;
  count: number;
  testId: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <Table data-testid={testId}>
        <TableHeader>
          <TableRow>
            {head.map((label, i) => (
              <TableHead key={i}>{label}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {count === 0 ? (
            <TableRow>
              <TableCell
                colSpan={head.length}
                className="py-10 text-center text-muted-foreground"
              >
                {empty}
              </TableCell>
            </TableRow>
          ) : (
            children
          )}
        </TableBody>
      </Table>
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  testId,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  testId?: string;
}) {
  return (
    <Card data-testid={testId}>
      <CardContent className="space-y-1 p-4">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-2xl font-semibold tabular-nums">{value}</div>
        {hint ? <div className="text-xs text-muted-foreground">{hint}</div> : null}
      </CardContent>
    </Card>
  );
}

// Saisie d'une quantité par article : seuls les champs remplis sont envoyés.
export function QuantityInputs({
  articles,
  defaults = {},
}: {
  articles: { id: string; name: string; unit: string }[];
  defaults?: Record<string, string>;
}) {
  const units: Record<string, string> = {
    KG: "kg",
    L: "L",
    PIECE: "pièce(s)",
    COLIS: "colis",
  };
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">Quantités</legend>
      <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-xl border p-3">
        {articles.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Ajoutez d&apos;abord des articles à la mercuriale.
          </p>
        ) : (
          articles.map((a) => (
            <label key={a.id} className="flex items-center gap-2 text-sm">
              <span className="flex-1">{a.name}</span>
              <input
                name={`qty:${a.id}`}
                inputMode="decimal"
                defaultValue={defaults[a.id]}
                aria-label={`Quantité ${a.name}`}
                className="h-8 w-24 rounded-full border border-input bg-transparent px-3 text-right text-sm"
              />
              <span className="w-14 text-xs text-muted-foreground">{units[a.unit]}</span>
            </label>
          ))
        )}
      </div>
    </fieldset>
  );
}

// Liste de cases à cocher dans un cadre défilant.
export function CheckList({
  legend,
  name,
  options,
}: {
  legend: string;
  name: string;
  options: { value: string; label: string }[];
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border p-3">
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={name} value={o.value} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
