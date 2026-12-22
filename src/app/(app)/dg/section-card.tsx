import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DgItem, DgSection } from "@/services/dg.service";

const MAX_ITEMS = 10;

export function SectionCard({
  section,
  tone = "warning",
  actions,
}: {
  section: DgSection;
  tone?: "warning" | "destructive";
  // Boutons de décision directe d'une ligne, quand la rubrique le permet.
  actions?: (item: DgItem) => React.ReactNode;
}) {
  return (
    <Card data-testid={`dg-${section.key}`}>
      <CardHeader className="flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          {section.label}
          <Badge variant={tone}>{section.items.length}</Badge>
        </CardTitle>
        <Link href={section.href} className="text-sm text-brand hover:underline">
          Tout voir
        </Link>
      </CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {section.items.slice(0, MAX_ITEMS).map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <div className="min-w-0">
                <Link href={item.href} className="font-medium hover:underline">
                  {item.title}
                </Link>
                {item.detail ? (
                  <div className="line-clamp-2 text-xs text-muted-foreground">
                    {item.detail}
                  </div>
                ) : null}
              </div>
              {actions ? actions(item) : null}
            </li>
          ))}
        </ul>
        {section.items.length > MAX_ITEMS ? (
          <p className="pt-2 text-xs text-muted-foreground">
            {section.items.length - MAX_ITEMS} autre(s) à retrouver dans « Tout
            voir ».
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
