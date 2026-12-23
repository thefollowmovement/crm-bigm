import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AccessDenied } from "@/components/access-denied";
import { ActionForm } from "@/components/form-dialog";
import { Field } from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import { formatQuantity } from "@/lib/supply";
import { getRound, listArticles, listSupplyDepots } from "@/services/supply.service";

import { saveCountAction } from "../../actions";
import { QuantityInputs } from "../../ui";

export const metadata: Metadata = { title: "Inventaire" };

export default async function RoundPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "supply:read")) return <AccessDenied />;

  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const round = await getRound(user, id);
  if (!round) notFound();
  const [depots, articles] = await Promise.all([
    listSupplyDepots(user),
    listArticles(user, { includeInactive: true }),
  ]);
  const selected = articles.filter((a) => round.ingredientIds.includes(a.id));
  const canWrite = can(user, "supply:write");
  const today = todayParis();

  return (
    <div className="space-y-6">
      <PageHeader
        title={round.title}
        description={
          <>
            À rendre avant le {formatDateFr(round.dueDate)} ·{" "}
            <Link href="/appro/inventaires" className="underline">
              Tous les inventaires
            </Link>
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {depots.map((depot) => {
          const count = round.counts.find((c) => c.depotId === depot.id);
          const quantities = Object.fromEntries(
            (count?.lines ?? []).map((l) => [
              l.ingredientId,
              formatQuantity(l.quantity),
            ])
          );
          return (
            <Card key={depot.id} data-testid={`count-${depot.code}`}>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>{depot.name}</CardTitle>
                {count ? (
                  <Badge variant="success">Compté le {formatDateFr(count.countedOn)}</Badge>
                ) : (
                  <Badge variant={round.dueDate < today ? "destructive" : "secondary"}>
                    {round.dueDate < today ? "En retard" : "Attendu"}
                  </Badge>
                )}
              </CardHeader>
              <CardContent>
                {canWrite ? (
                  <ActionForm
                    action={saveCountAction}
                    hidden={{ roundId: round.id, depotId: depot.id }}
                    submitLabel="Enregistrer le comptage"
                  >
                    <Field
                      label="Compté le"
                      name="countedOn"
                      id={`countedOn-${depot.id}`}
                      type="date"
                      required
                      defaultValue={count?.countedOn ?? today}
                    />
                    <QuantityInputs articles={selected} defaults={quantities} />
                  </ActionForm>
                ) : (
                  <ul className="text-sm">
                    {selected.map((a) => (
                      <li key={a.id}>
                        {a.name} : {quantities[a.id] ?? "—"}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
