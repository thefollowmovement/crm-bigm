"use client";

import * as React from "react";
import { Search } from "lucide-react";

import { filterRows, normalizeSearch } from "@/lib/search";

// Au-delà de ce nombre de lignes, une recherche apparaît au-dessus du tableau.
const MIN_ROWS = 8;

// Texte lisible d'une ligne, sans les choix des listes déroulantes (sinon
// chercher « livrée » garderait toutes les lignes).
function rowText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  if (node instanceof HTMLSelectElement) return "";
  return Array.from(node.childNodes, rowText).join(" ");
}

// Filtre à l'écran les lignes déjà chargées : masque, ne retire rien.
export function TableSearch({ children }: { children: React.ReactNode }) {
  const box = React.useRef<HTMLDivElement>(null);
  const [query, setQuery] = React.useState("");
  const [rows, setRows] = React.useState({ total: 0, shown: 0 });

  // Rejoué à chaque rendu : les lignes changent après un enregistrement.
  // Le setState n'a lieu que si les compteurs changent (pas de boucle).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    const list = box.current?.querySelectorAll<HTMLTableRowElement>(
      ":scope > div > table > tbody > tr"
    );
    if (!list) return;
    const active = list.length > MIN_ROWS && normalizeSearch(query) !== "";
    const kept = active ? filterRows(Array.from(list, rowText), query) : [];
    let shown = 0;
    list.forEach((row, i) => {
      row.hidden = active && !kept[i];
      if (!row.hidden) shown++;
    });
    if (rows.total !== list.length || rows.shown !== shown) {
      setRows({ total: list.length, shown });
    }
  });

  return (
    <div ref={box}>
      {rows.total > MIN_ROWS ? (
        <div className="relative max-w-sm p-3 print:hidden">
          <Search className="pointer-events-none absolute left-6 top-5.5 h-4 w-4 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              // Entrée ne doit pas envoyer le formulaire qui entoure le tableau.
              if (event.key === "Enter") event.preventDefault();
            }}
            placeholder="Rechercher dans la liste…"
            aria-label="Rechercher dans la liste"
            className="h-9 w-full rounded-full border border-input bg-transparent pl-9 pr-3 text-sm"
          />
        </div>
      ) : null}
      {children}
      {query && rows.total > MIN_ROWS && rows.shown === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">
          Aucun résultat pour « {query} ».
        </p>
      ) : null}
    </div>
  );
}
