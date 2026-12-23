import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { FormDialog } from "@/components/form-dialog";
import { Field } from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader, ViewTabs } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { addDaysIso, formatDateFr, todayParis } from "@/lib/dates";
import { formatMilli, whatsappLink } from "@/lib/supply";
import {
  getStockAnalysis,
  listArticles,
  listRounds,
  listSupplyDepots,
} from "@/services/supply.service";

import { createRoundAction } from "../actions";
import { CheckList, DataTable } from "../ui";

export const metadata: Metadata = { title: "Inventaires des dépôts" };

export default async function InventoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ vue?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "supply:read")) return <AccessDenied />;

  const { vue } = await searchParams;
  const view = vue === "stocks" || vue === "analyse" ? vue : "campagnes";
  const today = todayParis();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventaires des dépôts"
        description="Deux comptages par mois sur une sélection d'articles, puis analyse des écarts et des consommations."
      >
        {view === "campagnes" && can(user, "supply:write") ? (
          <NewRound user={user} today={today} />
        ) : null}
      </PageHeader>
      <ViewTabs
        active={view}
        tabs={[
          { key: "campagnes", label: "Inventaires", href: "/appro/inventaires" },
          { key: "stocks", label: "Stocks", href: "/appro/inventaires?vue=stocks" },
          {
            key: "analyse",
            label: "Écarts & consommations",
            href: "/appro/inventaires?vue=analyse",
          },
        ]}
      />
      {view === "campagnes" ? (
        <Rounds user={user} today={today} />
      ) : (
        <Stocks user={user} analysis={view === "analyse"} />
      )}
    </div>
  );
}

type User = Awaited<ReturnType<typeof requireUser>>;

async function NewRound({ user, today }: { user: User; today: string }) {
  const articles = await listArticles(user);
  return (
    <FormDialog
      action={createRoundAction}
      trigger={
        <>
          <Plus /> Demander un inventaire
        </>
      }
      title="Nouvel inventaire"
      testId="new-round-button"
      submitLabel="Lancer l'inventaire"
    >
      <Field label="Titre" name="title" required placeholder="Inventaire de mi-mois" />
      <Field
        label="À rendre avant le"
        name="dueDate"
        type="date"
        required
        defaultValue={addDaysIso(today, 3)}
      />
      <CheckList
        legend="Articles à compter"
        name="ingredientIds"
        options={articles.map((a) => ({ value: a.id, label: a.name }))}
      />
    </FormDialog>
  );
}

async function Rounds({ user, today }: { user: User; today: string }) {
  const [rounds, depots] = await Promise.all([
    listRounds(user),
    listSupplyDepots(user),
  ]);
  return (
    <DataTable
      testId="rounds-table"
      head={["Inventaire", "À rendre", "Dépôts comptés", "En retard — relancer"]}
      count={rounds.length}
      empty="Aucun inventaire demandé."
    >
      {rounds.map((round) => {
        const counted = new Set(round.counts.map((c) => c.depotId));
        const missing = depots.filter((d) => !counted.has(d.id));
        const late = round.dueDate < today;
        return (
          <TableRow key={round.id}>
            <TableCell className="font-medium">
              <Link
                href={`/appro/inventaires/${round.id}`}
                className="underline-offset-2 hover:underline"
              >
                {round.title}
              </Link>
              <div className="text-xs font-normal text-muted-foreground">
                {round.ingredientIds.length} article(s)
              </div>
            </TableCell>
            <TableCell>{formatDateFr(round.dueDate)}</TableCell>
            <TableCell>
              <Badge variant={missing.length === 0 ? "success" : "secondary"}>
                {depots.length - missing.length} / {depots.length}
              </Badge>
            </TableCell>
            <TableCell>
              {!late || missing.length === 0 ? (
                "—"
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {missing.map((depot) => {
                    const link = whatsappLink(
                      depot.contactPhone,
                      `Bonjour, pouvez-vous envoyer l'inventaire « ${round.title} » attendu le ${formatDateFr(round.dueDate)} ? Merci.`
                    );
                    return link ? (
                      <a key={depot.id} href={link} target="_blank" rel="noreferrer">
                        <Badge variant="destructive">{depot.name} ↗</Badge>
                      </a>
                    ) : (
                      <Badge key={depot.id} variant="destructive">
                        {depot.name}
                      </Badge>
                    );
                  })}
                </div>
              )}
            </TableCell>
          </TableRow>
        );
      })}
    </DataTable>
  );
}

async function Stocks({ user, analysis }: { user: User; analysis: boolean }) {
  const rows = await getStockAnalysis(user);
  const value = (milli: number | null) => (milli === null ? "—" : formatMilli(milli));
  return (
    <DataTable
      testId={analysis ? "analysis-table" : "stocks-table"}
      head={
        analysis
          ? ["Dépôt", "Article", "Précédent", "Reçu", "Sorti", "Compté", "Consommation"]
          : ["Dépôt", "Article", "Stock compté", "Compté le", "Jours restants"]
      }
      count={rows.length}
      empty="Aucun comptage saisi."
    >
      {rows.map((row) => (
        <TableRow key={`${row.depotId}:${row.ingredientId}`}>
          <TableCell>{row.depot}</TableCell>
          <TableCell className="font-medium">{row.article}</TableCell>
          {analysis ? (
            <>
              <TableCell className="tabular-nums">{value(row.previous)}</TableCell>
              <TableCell className="tabular-nums">{value(row.received)}</TableCell>
              <TableCell className="tabular-nums">{value(row.sent)}</TableCell>
              <TableCell className="tabular-nums">{value(row.current)}</TableCell>
              <TableCell className="tabular-nums">
                {row.anomaly ? (
                  <Badge variant="destructive">Écart {value(-row.consumption!)}</Badge>
                ) : (
                  value(row.consumption)
                )}
              </TableCell>
            </>
          ) : (
            <>
              <TableCell className="tabular-nums">{value(row.current)}</TableCell>
              <TableCell>{formatDateFr(row.countedOn)}</TableCell>
              <TableCell>
                {row.daysLeft === null ? (
                  "—"
                ) : (
                  <Badge variant={row.daysLeft < 15 ? "warning" : "secondary"}>
                    {row.daysLeft} j
                  </Badge>
                )}
              </TableCell>
            </>
          )}
        </TableRow>
      ))}
    </DataTable>
  );
}
