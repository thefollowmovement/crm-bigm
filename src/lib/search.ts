// Recherche simple, insensible à la casse et aux accents — fichier PUR.

export function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/œ/g, "oe")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Tous les mots saisis doivent être présents, dans n'importe quel ordre.
export function matchesSearch(text: string, query: string): boolean {
  const haystack = normalizeSearch(text);
  return normalizeSearch(query)
    .split(" ")
    .every((word) => haystack.includes(word));
}

// Lignes d'une liste à garder : celles qui contiennent l'expression telle
// quelle, sinon celles qui contiennent tous les mots (« demo 3 » ne doit pas
// garder toutes les lignes à cause d'un prix « 3,79 »).
export function filterRows(texts: string[], query: string): boolean[] {
  const phrase = normalizeSearch(query);
  const exact = texts.map((text) => normalizeSearch(text).includes(phrase));
  return exact.some(Boolean)
    ? exact
    : texts.map((text) => matchesSearch(text, query));
}

export type SearchEntry = {
  href: string;
  label: string;
  hint: string | null;
  keywords: string;
};

// Une entrée par page ; les titres qui correspondent passent devant les pages
// trouvées seulement par leur rubrique ou leur description.
export function searchEntries(
  entries: SearchEntry[],
  query: string,
  limit = 12
): SearchEntry[] {
  if (!normalizeSearch(query)) return [];
  const rank = (entry: SearchEntry) => {
    if (matchesSearch(entry.label, query)) return 0;
    return matchesSearch(
      `${entry.label} ${entry.hint ?? ""} ${entry.keywords}`,
      query
    )
      ? 1
      : null;
  };
  const found = new Map<string, { entry: SearchEntry; rank: number }>();
  for (const entry of entries) {
    const score = rank(entry);
    const current = found.get(entry.href);
    if (score !== null && (!current || score < current.rank)) {
      found.set(entry.href, { entry, rank: score });
    }
  }
  return [...found.values()]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((f) => f.entry);
}
