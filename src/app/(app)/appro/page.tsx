import type { Metadata } from "next";
import Link from "next/link";

import { AccessDenied } from "@/components/access-denied";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, ViewTabs } from "@/components/view-tabs";
import { APPRO_REFERENTIAL, APPRO_TASKS } from "@/lib/appro-referential";
import { requireUser } from "@/lib/auth/current-user";
import { can, type Permission } from "@/lib/authz/permissions";

export const metadata: Metadata = { title: "Fournisseurs & livraison" };

export default async function ApproHubPage({
  searchParams,
}: {
  searchParams: Promise<{ bloc?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "supply:read")) return <AccessDenied />;

  const { bloc } = await searchParams;
  const index = APPRO_REFERENTIAL.findIndex((_, i) => String(i + 1) === bloc);
  const blocks = index < 0 ? APPRO_REFERENTIAL : [APPRO_REFERENTIAL[index]];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fournisseurs & livraison"
        description={`Les ${APPRO_TASKS.length} activités du pôle : fournisseur DPS, plateformes de livraison, transverse.`}
      />
      <ViewTabs
        active={index < 0 ? "tous" : String(index + 1)}
        tabs={[
          { key: "tous", label: "Tout", href: "/appro" },
          ...APPRO_REFERENTIAL.map((block, i) => ({
            key: String(i + 1),
            label: block.title,
            href: `/appro?bloc=${i + 1}`,
          })),
        ]}
      />

      {blocks.map((block) => (
        <section key={block.title} className="space-y-3">
          <h2 className="text-lg font-semibold">{block.title}</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {block.sections.map((section) => (
              <Card key={section.title}>
                <CardHeader>
                  <CardTitle>{section.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y">
                    {section.tasks.map((task) => (
                      <li key={task.code} className="flex gap-3 py-2 text-sm">
                        <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">
                          {task.code}
                        </span>
                        {can(user, task.permission as Permission) ? (
                          <Link
                            href={task.href}
                            className="underline-offset-2 hover:underline"
                            data-testid={`task-${task.code}`}
                          >
                            {task.detail}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">{task.detail}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
