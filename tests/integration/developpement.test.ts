// Référentiel d'activités du pôle Développement (étapes 60 et 61).
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { db, pool } from "@/lib/db/client";
import { auditLogs, disciplinaryRecords, jobCandidates, premises } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/session";
import { ForbiddenError } from "@/lib/authz/guards";
import { todayParis } from "@/lib/dates";
import { canDownloadFile } from "@/lib/files/access";
import {
  getPerformances,
  listSuccursales,
  saveDailyStat,
} from "@/services/branch-stats.service";
import {
  addCandidate,
  addDisciplinaryRecord,
  addShift,
  createJobOpening,
  createTeamMember,
  getTeamMember,
  getWeekPlanning,
  listJobOpenings,
  listTeam,
} from "@/services/branch-team.service";
import { ensureSystemFolder } from "@/services/documents.service";
import {
  createOperation,
  getOperation,
  setOperationItemDone,
  updateOperation,
} from "@/services/operations.service";
import {
  addLeaseEvent,
  createPremises,
  listLeaseEvents,
  updatePremisesStudy,
} from "@/services/premises.service";
import { createProspect, updateCandidate } from "@/services/prospects.service";
import { resetDb } from "./setup/reset-db";
import {
  createTestEmployee,
  createTestStore,
  createTestUser,
} from "../helpers/factories";

type TestUser = Awaited<ReturnType<typeof createTestUser>>;

function asSession(user: TestUser): SessionUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    pole: user.pole,
    franchiseeId: user.franchiseeId,
  };
}

async function makeUser(role: SessionUser["role"]) {
  return asSession(await createTestUser({ role }));
}

const pdf = () => new File(["%PDF-1.4 test"], "cv.pdf", { type: "application/pdf" });

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetDb();
});

describe("instruction des sites et candidats", () => {
  const site = {
    address: "1 rue Test",
    city: "Lyon",
    postalCode: null,
    surfaceM2: null,
    monthlyRent: "2000.00",
    leaseRights: null,
    status: "DISPONIBLE" as const,
    agentId: null,
    notes: null,
  };

  it("qualification, dossier et suivi du bail", async () => {
    const dev = await makeUser("DEVELOPPEMENT");
    const local = await createPremises(dev, site);

    await updatePremisesStudy(dev, local.id, {
      footfallScore: 4,
      applicationDocs: ["KBIS"],
      offerRent: "1800.00",
      offerFreeMonths: 3,
    });
    await expect(
      updatePremisesStudy(dev, local.id, { footfallScore: 6 })
    ).rejects.toThrow("1 à 5");
    await expect(
      updatePremisesStudy(dev, local.id, { applicationDocs: ["INCONNU"] })
    ).rejects.toThrow("inconnue");

    await addLeaseEvent(dev, local.id, { stage: "LOI", eventDate: "2026-03-01", notes: null });
    await addLeaseEvent(dev, local.id, { stage: "SIGNE", eventDate: "2026-04-01", notes: "OK" });
    const row = await db.query.premises.findFirst({ where: eq(premises.id, local.id) });
    expect(row).toMatchObject({ leaseStage: "SIGNE", offerRent: "1800.00", footfallScore: 4 });
    expect((await listLeaseEvents(dev, local.id)).map((e) => e.stage)).toEqual(["SIGNE", "LOI"]);

    const compta = await makeUser("COMPTABILITE");
    await expect(updatePremisesStudy(compta, local.id, {})).rejects.toThrow(ForbiddenError);
  });

  it("suivi du candidat franchisé", async () => {
    const dev = await makeUser("DEVELOPPEMENT");
    const prospect = await createProspect(dev, {
      firstName: "Nora",
      lastName: "Test",
      email: null,
      phone: null,
      city: null,
      targetZone: null,
      budget: null,
      personalContribution: null,
      interestLevel: null,
      leadSource: null,
      assigneeId: null,
      agentId: null,
      nextFollowUpDate: null,
      notes: null,
    });
    const updated = await updateCandidate(dev, prospect.id, {
      financingStatus: "ACCORD",
      entryFee: "25000.00",
      royaltyPct: "5.50",
      dipDate: "2026-02-01",
    });
    expect(updated).toMatchObject({ financingStatus: "ACCORD", royaltyPct: "5.50" });
  });

  it("le pôle ouvre les rubriques business plans et pitch decks", async () => {
    const dev = await makeUser("DEVELOPPEMENT");
    expect(await ensureSystemFolder(dev, "business-plans")).toBeTruthy();
    expect(await ensureSystemFolder(dev, "pitch-decks")).toBeTruthy();
  });
});

describe("promotions et lancements", () => {
  const input = {
    kind: "PROMOTION" as const,
    title: "Menu à 8 €",
    description: null,
    productId: null,
    promoPrice: "8.00",
    startDate: "2026-03-01",
    endDate: "2026-03-31",
    objective: null,
    channels: ["SUR_PLACE", "PLATEFORME", "BORNE"] as ("SUR_PLACE" | "PLATEFORME" | "BORNE")[],
    borneScope: "SUCCURSALES" as const,
  };

  it("génère la mise en place par canal et trace ce qui est fait", async () => {
    const dev = await makeUser("DEVELOPPEMENT");
    await createTestStore({ code: "S-1", type: "SUCCURSALE" });
    await createTestStore({ code: "F-1", type: "FRANCHISE" });
    const operation = await createOperation(dev, input);
    const full = (await getOperation(dev, operation.id))!;
    expect(full.items.filter((i) => i.channel === "SUR_PLACE")).toHaveLength(3);
    expect(full.items.filter((i) => i.channel === "PLATEFORME")).toHaveLength(3);
    expect(full.items.filter((i) => i.channel === "BORNE").map((i) => i.label)).toEqual([
      expect.stringContaining("S-1"),
    ]);

    const done = await setOperationItemDone(dev, full.items[0].id, true);
    expect(done.doneById).toBe(dev.id);
    await expect(
      updateOperation(dev, operation.id, { endDate: "2026-02-01" })
    ).rejects.toThrow("précède");
  });

  it("lecture seule pour l'animation, rien pour le franchisé", async () => {
    const animateur = await makeUser("ANIMATION");
    await expect(createOperation(animateur, input)).rejects.toThrow(ForbiddenError);
    const franchise = await makeUser("FRANCHISE");
    await expect(getOperation(franchise, crypto.randomUUID())).rejects.toThrow(ForbiddenError);
  });
});

describe("succursales", () => {
  async function setup() {
    const dev = await makeUser("DEVELOPPEMENT");
    const succursale = await createTestStore({ type: "SUCCURSALE" });
    const franchise = await createTestStore({ type: "FRANCHISE" });
    return { dev, succursale, franchise };
  }

  it("suivi quotidien : une ligne par jour, panier moyen dérivé", async () => {
    const { dev, succursale, franchise } = await setup();
    const today = todayParis();
    expect((await listSuccursales(dev)).map((s) => s.id)).toEqual([succursale.id]);

    await saveDailyStat(dev, { storeId: succursale.id, date: today, revenue: "900.00", tickets: 90 });
    await saveDailyStat(dev, { storeId: succursale.id, date: today, revenue: "1000.00", tickets: 80 });
    const rows = await getPerformances(dev, { period: "jour", from: today, to: today });
    expect(rows).toEqual([
      expect.objectContaining({ revenue: "1000.00", tickets: 80, basket: "12.50", days: 1 }),
    ]);
    expect(
      await getPerformances(dev, { period: "semaine", from: today, to: today })
    ).toHaveLength(1);

    await expect(
      saveDailyStat(dev, { storeId: franchise.id, date: today, revenue: "1.00", tickets: 1 })
    ).rejects.toThrow(ForbiddenError);
    await expect(
      saveDailyStat(dev, { storeId: succursale.id, date: "2999-01-01", revenue: "1.00", tickets: 1 })
    ).rejects.toThrow("futur");
  });

  it("personnel, plannings et masse salariale : succursales uniquement", async () => {
    const { dev, succursale, franchise } = await setup();
    const member = await createTeamMember(dev, {
      storeId: succursale.id,
      firstName: "Ana",
      lastName: "Caisse",
      position: "Équipière",
      email: null,
      phone: null,
      contractType: "CDI",
      hireDate: "2026-01-05",
      endDate: null,
      salaryMonthly: "1900.00",
    });
    const siege = await createTestEmployee({ storeId: null });
    const autre = await createTestEmployee({ storeId: franchise.id });

    expect((await listTeam(dev)).map((e) => e.id)).toEqual([member.id]);
    await expect(getTeamMember(dev, siege.id)).rejects.toThrow(ForbiddenError);
    await expect(getTeamMember(dev, autre.id)).rejects.toThrow(ForbiddenError);

    const shift = { employeeId: member.id, date: "2026-03-02", startTime: "11:00", endTime: "15:00" };
    await addShift(dev, shift);
    await addShift(dev, { ...shift, startTime: "18:00", endTime: "22:30" });
    await expect(
      addShift(dev, { ...shift, startTime: "14:00", endTime: "19:00" })
    ).rejects.toThrow("créneau");
    const week = await getWeekPlanning(dev, succursale.id, "2026-03-02");
    expect(week.payroll).toBe("1900.00");
    expect(week.team[0].minutes).toBe(510);
    await expect(getWeekPlanning(dev, franchise.id, "2026-03-02")).rejects.toThrow(ForbiddenError);
  });

  it("recrutement et disciplinaire : pièces réservées et consultation tracée", async () => {
    const { dev, succursale } = await setup();
    const employee = await createTestEmployee({ storeId: succursale.id });
    const opening = await createJobOpening(dev, {
      storeId: succursale.id,
      title: "Équipier",
      contractType: "CDI",
      neededDate: null,
      notes: null,
    });
    const candidate = await addCandidate(
      dev,
      opening.id,
      { name: "Karim", phone: null, email: null, notes: null },
      pdf()
    );
    const record = await addDisciplinaryRecord(
      dev,
      employee.id,
      { type: "AVERTISSEMENT", date: "2026-03-01", reason: "Retards", decision: null },
      pdf()
    );
    const [listed] = await listJobOpenings(dev);
    expect(listed.candidates[0].attachments).toHaveLength(1);
    const member = await getTeamMember(dev, employee.id);
    expect(member.records[0].attachments).toHaveLength(1);

    const attachment = await db.query.fileAttachments.findFirst({
      where: (f, { eq: equals }) => equals(f.entityId, record.id),
    });
    const animateur = await makeUser("ANIMATION");
    expect((await canDownloadFile(dev, attachment!)).allowed).toBe(true);
    expect((await canDownloadFile(animateur, attachment!)).allowed).toBe(false);
    await expect(listTeam(animateur)).rejects.toThrow(ForbiddenError);

    // Un fichier refusé ne laisse aucune trace.
    const bad = new File(["x"], "virus.exe");
    await expect(
      addCandidate(dev, opening.id, { name: "X", phone: null, email: null, notes: null }, bad)
    ).rejects.toThrow();
    await expect(
      addDisciplinaryRecord(
        dev,
        employee.id,
        { type: "BLAME", date: "2026-03-02", reason: "x", decision: null },
        bad
      )
    ).rejects.toThrow();
    expect(await db.select().from(jobCandidates)).toHaveLength(1);
    expect(await db.select().from(disciplinaryRecords)).toHaveLength(1);
    expect(candidate.name).toBe("Karim");
    expect((await db.select().from(auditLogs)).length).toBeGreaterThan(0);
  });
});
