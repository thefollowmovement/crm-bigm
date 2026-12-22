import type { Metadata } from "next";

import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { listPendingValidations, type DgItem } from "@/services/dg.service";
import { AccessDenied } from "@/components/access-denied";
import { ActionButton } from "@/components/form-dialog";
import { PageHeader } from "@/components/view-tabs";

import { decideDelistingAction } from "../../fournisseurs/actions";
import { decideAgreementAction } from "../../juridique/actions";
import { SectionCard } from "../section-card";

export const metadata: Metadata = { title: "À valider" };

export default async function PendingPage() {
  const user = await requireUser();
  if (!can(user, "direction:cockpit")) return <AccessDenied />;
  const sections = (await listPendingValidations(user)).filter(
    (s) => s.items.length > 0
  );
  const total = sections.reduce((sum, s) => sum + s.items.length, 0);

  // Décision directe quand la ligne suffit à juger. Les plans, sites et
  // notes de frais s'ouvrent d'abord (pièces et montants à consulter).
  const decisions: Record<string, (item: DgItem) => React.ReactNode> = {
    accords: (item) => (
      <div className="flex gap-2">
        <ActionButton
          action={decideAgreementAction}
          hidden={{ caseId: item.id, decision: "VALIDER" }}
          variant="default"
        >
          Valider
        </ActionButton>
        <ActionButton
          action={decideAgreementAction}
          hidden={{ caseId: item.id, decision: "REFUSER" }}
        >
          Refuser
        </ActionButton>
      </div>
    ),
    dereferencements: (item) => (
      <div className="flex gap-2">
        <ActionButton
          action={decideDelistingAction}
          hidden={{ id: item.id, decision: "VALIDER" }}
          variant="default"
        >
          Valider
        </ActionButton>
        <ActionButton
          action={decideDelistingAction}
          hidden={{ id: item.id, decision: "REFUSER" }}
        >
          Refuser
        </ActionButton>
      </div>
    ),
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="À valider"
        description={
          total === 0
            ? "Rien n'attend votre décision."
            : `${total} élément${total > 1 ? "s" : ""} en attente d'une décision.`
        }
      />
      <div className="grid gap-4 xl:grid-cols-2">
        {sections.map((section) => (
          <SectionCard
            key={section.key}
            section={section}
            actions={decisions[section.key]}
          />
        ))}
      </div>
    </div>
  );
}
