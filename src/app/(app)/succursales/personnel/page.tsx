import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { FormDialog } from "@/components/form-dialog";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr } from "@/lib/dates";
import { EMPLOYEE_CONTRACT_TYPE_LABELS } from "@/lib/labels";
import { listSuccursales } from "@/services/branch-stats.service";
import { listTeam } from "@/services/branch-team.service";

import { createTeamMemberAction } from "./actions";
import { MemberFields } from "./fields";

export const metadata: Metadata = { title: "Personnel des succursales" };

export default async function TeamPage() {
  const user = await requireUser();
  if (!can(user, "branch:team")) return <AccessDenied />;
  const [team, stores] = await Promise.all([listTeam(user), listSuccursales(user)]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personnel & disciplinaire"
        description="Administration du personnel des succursales et suivi disciplinaire."
      >
        {stores.length > 0 ? (
          <FormDialog
            action={createTeamMemberAction}
            trigger={
              <>
                <Plus /> Nouveau salarié
              </>
            }
            title="Salarié de succursale"
            testId="new-team-member-button"
            submitLabel="Ajouter"
          >
            <MemberFields stores={stores} />
          </FormDialog>
        ) : null}
      </PageHeader>

      <div className="rounded-xl border bg-card">
        <Table data-testid="team-table">
          <TableHeader>
            <TableRow>
              <TableHead>Salarié</TableHead>
              <TableHead>Succursale</TableHead>
              <TableHead>Poste</TableHead>
              <TableHead>Contrat</TableHead>
              <TableHead>Embauche</TableHead>
              <TableHead>État</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {team.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  Aucun salarié en succursale.
                </TableCell>
              </TableRow>
            ) : (
              team.map((employee) => (
                <TableRow key={employee.id}>
                  <TableCell>
                    <Link
                      href={`/succursales/personnel/${employee.id}`}
                      className="font-medium underline-offset-2 hover:underline"
                    >
                      {employee.firstName} {employee.lastName}
                    </Link>
                  </TableCell>
                  <TableCell>{employee.store?.code} — {employee.store?.name}</TableCell>
                  <TableCell>{employee.position}</TableCell>
                  <TableCell>{EMPLOYEE_CONTRACT_TYPE_LABELS[employee.contractType]}</TableCell>
                  <TableCell>{formatDateFr(employee.hireDate)}</TableCell>
                  <TableCell>
                    <Badge variant={employee.isActive ? "success" : "secondary"}>
                      {employee.isActive ? "En poste" : "Sorti"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
