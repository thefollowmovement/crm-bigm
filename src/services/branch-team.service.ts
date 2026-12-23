import "server-only";

import { and, asc, desc, eq, gte, inArray, lte } from "drizzle-orm";

import { db } from "@/lib/db/client";
import {
  disciplinaryRecords,
  employeeShifts,
  employees,
  fileAttachments,
  jobCandidates,
  jobOpenings,
} from "@/db/schema";
import { auditedDelete, auditedInsert, auditedUpdate } from "@/lib/db/audited";
import { assertCan, ForbiddenError } from "@/lib/authz/guards";
import type { SessionUser } from "@/lib/auth/session";
import { saveUpload, validateUpload } from "@/lib/files/storage";
import { addDaysIso } from "@/lib/dates";
import { addAmounts } from "@/lib/money";
import { shiftMinutes, shiftsOverlap } from "@/lib/shifts";
import {
  assertSuccursale,
  listSuccursales,
} from "@/services/branch-stats.service";

// Équipes des SUCCURSALES uniquement (SUC-05 à SUC-07) : recrutement,
// plannings, masse salariale et disciplinaire. Les salariés du siège et des
// franchisés ne sont jamais accessibles par ce service.

// Fichier vérifié AVANT toute écriture : un refus ne laisse rien derrière lui.
function assertUploadable(file: File | null | undefined) {
  if (!file) return;
  const check = validateUpload({ originalName: file.name, sizeBytes: file.size });
  if (!check.ok) throw new Error(check.error);
}

async function succursaleIds(actor: SessionUser) {
  return (await listSuccursales(actor)).map((s) => s.id);
}

async function findEmployee(actor: SessionUser, employeeId: string) {
  const row = await db.query.employees.findFirst({
    where: eq(employees.id, employeeId),
    with: { store: { columns: { id: true, code: true, name: true } } },
  });
  if (!row?.storeId || !(await succursaleIds(actor)).includes(row.storeId)) {
    throw new ForbiddenError("Salarié hors des succursales.");
  }
  return row;
}

// ── Personnel ────────────────────────────────────────────────────

export async function listTeam(actor: SessionUser, storeId?: string | null) {
  assertCan(actor, "branch:team");
  const ids = (await succursaleIds(actor)).filter(
    (id) => !storeId || id === storeId
  );
  if (ids.length === 0) return [];
  return db.query.employees.findMany({
    where: inArray(employees.storeId, ids),
    with: { store: { columns: { code: true, name: true } } },
    orderBy: [asc(employees.lastName), asc(employees.firstName)],
  });
}

export async function getTeamMember(actor: SessionUser, employeeId: string) {
  assertCan(actor, "branch:team");
  const employee = await findEmployee(actor, employeeId);
  const records = await db.query.disciplinaryRecords.findMany({
    where: eq(disciplinaryRecords.employeeId, employeeId),
    orderBy: [desc(disciplinaryRecords.date), desc(disciplinaryRecords.createdAt)],
  });
  const files = records.length
    ? await db.query.fileAttachments.findMany({
        where: and(
          eq(fileAttachments.entityType, "DISCIPLINARY"),
          inArray(
            fileAttachments.entityId,
            records.map((r) => r.id)
          )
        ),
        columns: { id: true, entityId: true, originalName: true },
      })
    : [];
  return {
    ...employee,
    records: records.map((record) => ({
      ...record,
      attachments: files.filter((f) => f.entityId === record.id),
    })),
  };
}

export type TeamMemberInput = {
  storeId: string;
  firstName: string;
  lastName: string;
  position: string;
  email: string | null;
  phone: string | null;
  contractType: (typeof employees.$inferSelect)["contractType"];
  hireDate: string;
  endDate: string | null;
  salaryMonthly: string | null;
};

export async function createTeamMember(actor: SessionUser, input: TeamMemberInput) {
  assertCan(actor, "branch:team");
  await assertSuccursale(actor, input.storeId);
  return auditedInsert({ id: actor.id }, employees, { ...input });
}

export async function updateTeamMember(
  actor: SessionUser,
  employeeId: string,
  input: TeamMemberInput & { isActive: boolean }
) {
  assertCan(actor, "branch:team");
  await findEmployee(actor, employeeId);
  await assertSuccursale(actor, input.storeId);
  return auditedUpdate({ id: actor.id }, employees, employeeId, { ...input });
}

export async function addDisciplinaryRecord(
  actor: SessionUser,
  employeeId: string,
  input: {
    type: (typeof disciplinaryRecords.$inferSelect)["type"];
    date: string;
    reason: string;
    decision: string | null;
  },
  file?: File | null
) {
  assertCan(actor, "branch:team");
  await findEmployee(actor, employeeId);
  assertUploadable(file);
  const record = await auditedInsert({ id: actor.id }, disciplinaryRecords, {
    employeeId,
    ...input,
    createdById: actor.id,
  });
  if (file) {
    await saveUpload(actor, file, {
      entityType: "DISCIPLINARY",
      entityId: record.id,
    });
  }
  return record;
}

// ── Plannings & masse salariale ──────────────────────────────────

export async function getWeekPlanning(
  actor: SessionUser,
  storeId: string,
  weekStart: string
) {
  assertCan(actor, "branch:team");
  await assertSuccursale(actor, storeId);
  const team = await db.query.employees.findMany({
    where: and(eq(employees.storeId, storeId), eq(employees.isActive, true)),
    orderBy: [asc(employees.lastName), asc(employees.firstName)],
  });
  const shifts = team.length
    ? await db.query.employeeShifts.findMany({
        where: and(
          inArray(
            employeeShifts.employeeId,
            team.map((e) => e.id)
          ),
          gte(employeeShifts.date, weekStart),
          lte(employeeShifts.date, addDaysIso(weekStart, 6))
        ),
        orderBy: [asc(employeeShifts.date), asc(employeeShifts.startTime)],
      })
    : [];
  const salaries = team
    .map((e) => e.salaryMonthly)
    .filter((s): s is string => s !== null);
  return {
    team: team.map((employee) => {
      const mine = shifts.filter((s) => s.employeeId === employee.id);
      return {
        ...employee,
        shifts: mine,
        minutes: mine.reduce(
          (sum, s) => sum + shiftMinutes(s.startTime, s.endTime),
          0
        ),
      };
    }),
    payroll: addAmounts(...salaries),
    missingSalaries: team.length - salaries.length,
  };
}

export async function addShift(
  actor: SessionUser,
  input: {
    employeeId: string;
    date: string;
    startTime: string;
    endTime: string;
  }
) {
  assertCan(actor, "branch:team");
  await findEmployee(actor, input.employeeId);
  shiftMinutes(input.startTime, input.endTime); // valide les heures
  const sameDay = await db.query.employeeShifts.findMany({
    where: and(
      eq(employeeShifts.employeeId, input.employeeId),
      eq(employeeShifts.date, input.date)
    ),
  });
  if (sameDay.some((shift) => shiftsOverlap(shift, input))) {
    throw new Error("Ce salarié a déjà un créneau sur ces horaires.");
  }
  return auditedInsert({ id: actor.id }, employeeShifts, {
    ...input,
    createdById: actor.id,
  });
}

export async function removeShift(actor: SessionUser, shiftId: string) {
  assertCan(actor, "branch:team");
  const shift = await db.query.employeeShifts.findFirst({
    where: eq(employeeShifts.id, shiftId),
  });
  if (!shift) throw new Error("Créneau introuvable.");
  await findEmployee(actor, shift.employeeId);
  await auditedDelete({ id: actor.id }, employeeShifts, shiftId);
}

// ── Recrutement ──────────────────────────────────────────────────

export async function listJobOpenings(actor: SessionUser) {
  assertCan(actor, "branch:team");
  const ids = await succursaleIds(actor);
  if (ids.length === 0) return [];
  const openings = await db.query.jobOpenings.findMany({
    where: inArray(jobOpenings.storeId, ids),
    with: {
      store: { columns: { code: true, name: true } },
      candidates: { orderBy: [desc(jobCandidates.createdAt)] },
    },
    orderBy: [asc(jobOpenings.status), desc(jobOpenings.createdAt)],
  });
  const candidateIds = openings.flatMap((o) => o.candidates.map((c) => c.id));
  const files = candidateIds.length
    ? await db.query.fileAttachments.findMany({
        where: and(
          eq(fileAttachments.entityType, "JOB_CANDIDATE"),
          inArray(fileAttachments.entityId, candidateIds)
        ),
        columns: { id: true, entityId: true, originalName: true },
      })
    : [];
  return openings.map((opening) => ({
    ...opening,
    candidates: opening.candidates.map((candidate) => ({
      ...candidate,
      attachments: files.filter((f) => f.entityId === candidate.id),
    })),
  }));
}

export async function createJobOpening(
  actor: SessionUser,
  input: {
    storeId: string;
    title: string;
    contractType: (typeof jobOpenings.$inferSelect)["contractType"];
    neededDate: string | null;
    notes: string | null;
  }
) {
  assertCan(actor, "branch:team");
  await assertSuccursale(actor, input.storeId);
  return auditedInsert({ id: actor.id }, jobOpenings, {
    ...input,
    createdById: actor.id,
  });
}

async function findOpening(actor: SessionUser, openingId: string) {
  const opening = await db.query.jobOpenings.findFirst({
    where: eq(jobOpenings.id, openingId),
  });
  if (!opening) throw new Error("Poste introuvable.");
  await assertSuccursale(actor, opening.storeId);
  return opening;
}

export async function setJobOpeningStatus(
  actor: SessionUser,
  openingId: string,
  status: (typeof jobOpenings.$inferSelect)["status"]
) {
  assertCan(actor, "branch:team");
  await findOpening(actor, openingId);
  return auditedUpdate({ id: actor.id }, jobOpenings, openingId, { status });
}

export async function addCandidate(
  actor: SessionUser,
  openingId: string,
  input: {
    name: string;
    phone: string | null;
    email: string | null;
    notes: string | null;
  },
  cv?: File | null
) {
  assertCan(actor, "branch:team");
  await findOpening(actor, openingId);
  assertUploadable(cv);
  const candidate = await auditedInsert({ id: actor.id }, jobCandidates, {
    openingId,
    ...input,
    createdById: actor.id,
  });
  if (cv) {
    await saveUpload(actor, cv, {
      entityType: "JOB_CANDIDATE",
      entityId: candidate.id,
    });
  }
  return candidate;
}

export async function setCandidateStatus(
  actor: SessionUser,
  candidateId: string,
  status: (typeof jobCandidates.$inferSelect)["status"]
) {
  assertCan(actor, "branch:team");
  const candidate = await db.query.jobCandidates.findFirst({
    where: eq(jobCandidates.id, candidateId),
  });
  if (!candidate) throw new Error("Candidature introuvable.");
  await findOpening(actor, candidate.openingId);
  return auditedUpdate({ id: actor.id }, jobCandidates, candidateId, { status });
}
