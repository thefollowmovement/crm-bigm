import type { Metadata } from "next";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { listDgAlerts } from "@/services/dg.service";
import { AccessDenied } from "@/components/access-denied";
import { PageHeader } from "@/components/view-tabs";

import { SectionCard } from "../section-card";

export const metadata: Metadata = { title: "Alertes" };

export default async function AlertsPage() {
  const user = await requireUser();
  if (!can(user, "direction:cockpit")) return <AccessDenied />;
  const sections = (await listDgAlerts(user)).filter((s) => s.items.length > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alertes"
        description={
          sections.length === 0
            ? "Aucune alerte en cours."
            : "Ce qui demande votre attention sur le réseau, les impayés, le juridique et les échéances."
        }
      />
      <div className="grid gap-4 xl:grid-cols-2">
        {sections.map((section) => (
          <SectionCard key={section.key} section={section} tone="destructive" />
        ))}
      </div>
    </div>
  );
}
