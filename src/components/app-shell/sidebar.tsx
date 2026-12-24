"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Building,
  Calculator,
  ChevronRight,
  LayoutGrid,
  Network,
  Shuffle,
  Store,
  Truck,
  Bike,
  type LucideIcon,
} from "lucide-react";

import { APPRO_COVERED_HREFS, APPRO_REFERENTIAL } from "@/lib/appro-referential";
import { DEV_COVERED_HREFS, DEV_REFERENTIAL } from "@/lib/dev-referential";
import type { SearchEntry } from "@/lib/search";
import { cn } from "@/lib/utils";
import { DG_COVERED_HREFS, DG_NAV_GROUPS } from "./dg-nav-config";
import { MenuSearch } from "./menu-search";
import { NAV_SECTIONS, type NavItem } from "./nav-config";

type Params = { get(name: string): string | null };

// Icônes des quatre blocs du référentiel développement, dans l'ordre.
const BLOCK_ICONS = [Network, Calculator, Store, Building];
// Idem pour les trois blocs du pôle Fournisseurs & livraison.
const APPRO_ICONS = [Truck, Bike, Shuffle];

// Précision avec laquelle une entrée désigne la page courante (0 = pas du
// tout). La plus précise gagne : « /juridique?type=… » avant « /juridique ».
function matchScore(href: string, pathname: string, params: Params): number {
  const [path, query] = href.split("?");
  if (query) {
    if (pathname !== path) return 0;
    const wanted = [...new URLSearchParams(query)];
    return wanted.every(([key, value]) => params.get(key) === value)
      ? path.length + 1000
      : 0;
  }
  // Une rubrique documentaire redirige vers la bibliothèque (étape 55).
  const rubrique = path.match(/^\/documents\/rubrique\/(.+)$/)?.[1];
  if (rubrique && pathname === "/documents" && params.get("rubrique") === rubrique) {
    return path.length + 1000;
  }
  if (path === "/") return pathname === "/" ? 1 : 0;
  return pathname === path || pathname.startsWith(path + "/") ? path.length : 0;
}

function CountBadge({ count, testId }: { count: number; testId?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-semibold text-brand-foreground"
      data-testid={testId}
    >
      {count}
    </span>
  );
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  count,
}: {
  href: string;
  label: string;
  icon?: LucideIcon;
  active: boolean;
  count: number;
}) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors",
          active
            ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground shadow-sm ring-1 ring-black/[0.04]"
            : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
        )}
      >
        {Icon ? <Icon className="h-4 w-4 shrink-0" /> : null}
        <span className="flex-1">{label}</span>
        <CountBadge
          count={count}
          testId={`nav-badge-${href.replaceAll("/", "-").slice(1)}`}
        />
      </Link>
    </li>
  );
}

function Group({
  title,
  icon: Icon,
  open,
  count,
  children,
}: {
  title: string;
  icon: LucideIcon;
  open: boolean;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <details open={open} className="group/nav">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-sidebar-accent-foreground hover:bg-sidebar-accent/60 [&::-webkit-details-marker]:hidden">
        <Icon className="h-4 w-4 shrink-0" />
        <span className="flex-1">{title}</span>
        {/* Rappel du compteur quand le groupe est replié. */}
        <span className="group-open/nav:hidden">
          <CountBadge count={count} />
        </span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-50 transition-transform group-open/nav:rotate-90" />
      </summary>
      <div className="mt-1 space-y-3 pl-4">{children}</div>
    </details>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/60">
      {children}
    </div>
  );
}

// `allowedHrefs` est calculé côté serveur à partir de la matrice de
// permissions : le filtrage UI n'est que cosmétique, la garde autoritaire
// reste dans chaque page/action. `badges` (étape 54) : compteurs par href,
// calculés côté serveur eux aussi. `dg` (étape 56) : menu suivant
// l'arborescence de la direction générale. `development` (étape 61) : menu
// suivant le référentiel d'activités du pôle développement ; `appro`
// (étape 62) : celui du pôle Fournisseurs & livraison.
export function Sidebar({
  allowedHrefs,
  badges = {},
  dg = false,
  development = false,
  appro = false,
}: {
  allowedHrefs: string[];
  badges?: Record<string, number>;
  dg?: boolean;
  development?: boolean;
  appro?: boolean;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const allowed = new Set(allowedHrefs);

  // Menu « à arborescence » : DG ou référentiel d'un pôle.
  const tree = dg || development || appro;
  const covered = dg
    ? DG_COVERED_HREFS
    : appro
      ? APPRO_COVERED_HREFS
      : DEV_COVERED_HREFS;
  // Page d'accueil du référentiel du pôle, affichée en tête de menu.
  const hub = appro
    ? "/appro"
    : development
      ? "/developpement/referentiel"
      : null;
  const pole = appro
    ? { blocks: APPRO_REFERENTIAL, icons: APPRO_ICONS }
    : development
      ? { blocks: DEV_REFERENTIAL, icons: BLOCK_ICONS }
      : null;

  const top = tree
    ? NAV_SECTIONS.flatMap((s) =>
        s.title === null
          ? s.items
          : s.items.filter((item) => item.href === hub)
      )
        .filter((item) => allowed.has(item.href))
        // « Tableau de bord » est le nom du premier groupe de l'arborescence.
        .map((item) =>
          dg && item.href === "/" ? { ...item, label: "Accueil" } : item
        )
    : [];
  const groups = (
    dg
      ? DG_NAV_GROUPS.map((group) => ({
          title: group.title,
          icon: group.icon,
          sections: [{ title: null as string | null, items: group.items }],
        }))
      : pole
        ? pole.blocks.map((block, i) => ({
            title: block.title,
            icon: pole.icons[i],
            sections: block.sections.map((section) => ({
              title: section.title as string | null,
              items: section.tasks.map((t) => ({
                href: t.href,
                label: `${t.code} · ${t.label}`,
              })),
            })),
          }))
        : []
  )
    .map((group) => {
      const groupSections = group.sections
        .map((s) => ({
          title: s.title,
          items: s.items.filter((item) => allowed.has(item.href)),
        }))
        .filter((s) => s.items.length > 0);
      return {
        ...group,
        sections: groupSections,
        items: groupSections.flatMap((s) => s.items),
      };
    })
    .filter((group) => group.items.length > 0);
  const sections = NAV_SECTIONS.filter((s) => !tree || s.title !== null)
    .map((section) => ({
      title: section.title,
      items: section.items.filter(
        (item) => allowed.has(item.href) && !(tree && covered.has(item.href))
      ),
    }))
    .filter((section) => section.items.length > 0);

  const visible = [
    ...top,
    ...groups.flatMap((g) => g.items),
    ...sections.flatMap((s) => s.items),
  ];
  const best = Math.max(
    0,
    ...visible.map((item) => matchScore(item.href, pathname, params))
  );
  const isActive = (href: string) =>
    best > 0 && matchScore(href, pathname, params) === best;
  const total = (items: { href: string }[]) =>
    items.reduce((sum, item) => sum + (badges[item.href] ?? 0), 0);

  const renderItems = (
    items: (NavItem | { href: string; label: string })[]
  ) => (
    <ul className="space-y-1">
      {items.map((item) => (
        <NavLink
          key={item.href}
          href={item.href}
          label={item.label}
          icon={"icon" in item ? item.icon : undefined}
          active={isActive(item.href)}
          count={badges[item.href] ?? 0}
        />
      ))}
    </ul>
  );

  const renderSections = () =>
    sections.map((section, i) => (
      <div key={section.title ?? i}>
        {section.title ? <SectionTitle>{section.title}</SectionTitle> : null}
        {renderItems(section.items)}
      </div>
    ));

  const others = sections.flatMap((s) => s.items);

  // Recherche : tout ce que le menu propose, plus les activités détaillées des
  // pôles (la direction les retrouve même si son menu ne les liste pas).
  const searchable: SearchEntry[] = [
    ...top.map((item) => ({ ...item, hint: null, keywords: "" })),
    ...groups.flatMap((g) =>
      g.items.map((item) => ({ ...item, hint: g.title, keywords: "" }))
    ),
    ...sections.flatMap((s) =>
      s.items.map((item) => ({ ...item, hint: s.title, keywords: "" }))
    ),
    ...[...APPRO_REFERENTIAL, ...DEV_REFERENTIAL].flatMap((block) =>
      block.sections.flatMap((section) =>
        section.tasks
          .filter((task) => (tree ? allowed.has(task.href) : false))
          .map((task) => ({
            href: task.href,
            label: task.label,
            hint: block.title,
            keywords: `${task.code} ${section.title} ${task.detail}`,
          }))
      )
    ),
  ];

  return (
    <aside
      className={cn(
        "hidden shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex",
        tree ? "w-72" : "w-60"
      )}
    >
      <div className="flex h-16 items-center gap-2.5 px-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-sm font-bold text-brand-foreground shadow-sm">
          M
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-sidebar-accent-foreground">
            CRM Big M
          </div>
          <div className="text-xs text-sidebar-foreground/80">
            {dg
              ? "Direction générale"
              : appro
                ? "Fournisseurs & livraison"
                : development
                ? "Pôle Développement"
                : "Réseau de franchise"}
          </div>
        </div>
      </div>
      <MenuSearch entries={searchable}>
        {tree ? (
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-6 pt-2">
          <div className="pb-3">{renderItems(top)}</div>
          {groups.map((group, i) => (
            <Group
              key={group.title}
              title={group.title}
              icon={group.icon}
              open={i === 0 || group.items.some((item) => isActive(item.href))}
              count={total(group.items)}
            >
              {group.sections.map((section, j) => (
                <div key={section.title ?? j}>
                  {section.title ? (
                    <SectionTitle>{section.title}</SectionTitle>
                  ) : null}
                  {renderItems(section.items)}
                </div>
              ))}
            </Group>
          ))}
          {others.length > 0 ? (
            <div className="mt-3 border-t pt-3">
              <Group
                title="Autres modules"
                icon={LayoutGrid}
                open={others.some((item) => isActive(item.href))}
                count={total(others)}
              >
                {renderSections()}
              </Group>
            </div>
          ) : null}
        </nav>
      ) : (
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-6 pt-2">
          {renderSections()}
        </nav>
        )}
      </MenuSearch>
    </aside>
  );
}
