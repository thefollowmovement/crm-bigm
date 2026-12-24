"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { searchEntries, type SearchEntry } from "@/lib/search";

// Recherche d'un module dans le menu (raccourci Ctrl/⌘ + K). Pendant la
// saisie, les résultats remplacent le menu.
export function MenuSearch({
  entries,
  children,
}: {
  entries: SearchEntry[];
  children: React.ReactNode;
}) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const results = searchEntries(entries, query);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <div className="relative px-3 pb-1">
        <Search className="pointer-events-none absolute left-6 top-2.5 h-4 w-4 opacity-50" />
        <Input
          ref={input}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setQuery("");
            if (event.key === "Enter" && results[0]) {
              router.push(results[0].href);
              setQuery("");
            }
          }}
          placeholder="Rechercher un module…"
          aria-label="Rechercher un module"
          className="pl-9"
        />
      </div>
      {query.trim() ? (
        <div
          className="flex-1 overflow-y-auto px-3 pb-6 pt-2"
          data-testid="menu-search-results"
        >
          {results.length === 0 ? (
            <p className="px-3 text-sm">Aucun module trouvé.</p>
          ) : (
            <ul className="space-y-1">
              {results.map((entry) => (
                <li key={entry.href}>
                  <Link
                    href={entry.href}
                    onClick={() => setQuery("")}
                    className="block rounded-xl px-3 py-2 text-sm hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
                  >
                    {entry.label}
                    {entry.hint ? (
                      <span className="block text-xs opacity-60">{entry.hint}</span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        children
      )}
    </>
  );
}
