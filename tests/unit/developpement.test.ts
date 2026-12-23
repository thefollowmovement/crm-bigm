import { describe, expect, it } from "vitest";

import { PERMISSIONS, can } from "@/lib/authz/permissions";
import { DEV_REFERENTIAL, DEV_TASKS } from "@/lib/dev-referential";
import { dipWarning } from "@/lib/dip";
import { operationStatus } from "@/lib/operations";
import { formatHours, shiftMinutes, shiftsOverlap } from "@/lib/shifts";
import { computeForecast, siteScore } from "@/lib/site-study";

describe("référentiel du développement", () => {
  it("reprend les 24 tâches en 4 blocs (13 / 2 / 7 / 2)", () => {
    expect(DEV_REFERENTIAL.map((b) => b.title)).toEqual([
      "Développement",
      "Contrôle de gestion",
      "Gestion de succursales",
      "Gestion de la relation",
    ]);
    expect(
      DEV_REFERENTIAL.map((b) => b.sections.flatMap((s) => s.tasks).length)
    ).toEqual([13, 2, 7, 2]);
    expect(new Set(DEV_TASKS.map((t) => t.code)).size).toBe(24);
    expect(new Set(DEV_TASKS.map((t) => t.href)).size).toBe(24);
  });

  it("chaque tâche est accessible au pôle et à la direction", () => {
    for (const task of DEV_TASKS) {
      for (const role of ["DEVELOPPEMENT", "DIRECTION", "ADMIN"] as const) {
        expect(
          can({ role }, task.permission as Parameters<typeof can>[1]),
          `${role} ${task.code}`
        ).toBe(true);
      }
    }
  });

  it("données des équipes de succursale : pôle, RH et direction seuls", () => {
    for (const role of Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[]) {
      expect(can({ role }, "branch:team"), role).toBe(
        ["ADMIN", "DIRECTION", "DEVELOPPEMENT", "RH"].includes(role)
      );
      expect(can({ role }, "branch:operate"), role).toBe(
        ["ADMIN", "DIRECTION", "DEVELOPPEMENT"].includes(role)
      );
    }
  });
});

describe("instruction d'un site", () => {
  const scores = {
    footfallScore: 4,
    competitionScore: 3,
    catchmentScore: 5,
    accessibilityScore: 4,
  };

  it("note sur 100 quand les quatre critères sont notés", () => {
    expect(siteScore(scores)).toEqual({ score: 80, filled: 4 });
    expect(siteScore({ ...scores, catchmentScore: null })).toEqual({
      score: null,
      filled: 3,
    });
  });

  it("prévisionnel et point mort au centime", () => {
    const forecast = computeForecast({
      forecastRevenue: "50000.00",
      forecastFoodCostPct: "30.00",
      forecastPayroll: "14000.00",
      forecastOtherFixed: "3600.00",
      forecastVariablePct: "10.00",
      monthlyRent: "2400.00",
    });
    expect(forecast).toEqual({
      foodCost: "15000.00",
      otherVariable: "5000.00",
      fixedCosts: "20000.00",
      result: "10000.00",
      breakEven: "33333.34",
    });
  });

  it("pas de point mort si les charges variables atteignent 100 %", () => {
    const forecast = computeForecast({
      forecastRevenue: null,
      forecastFoodCostPct: "60.00",
      forecastPayroll: null,
      forecastOtherFixed: null,
      forecastVariablePct: "40.00",
      monthlyRent: "1000.00",
    });
    expect(forecast.breakEven).toBeNull();
    expect(forecast.result).toBeNull();
  });
});

describe("loi Doubin", () => {
  const base = { dipDate: "2026-03-01", entryFeePaidDate: null, franchiseSignedDate: null };

  it("alerte sous 20 jours, pas à 20 jours", () => {
    expect(dipWarning(base)).toBeNull();
    expect(dipWarning({ ...base, franchiseSignedDate: "2026-03-20" })).toContain("20 jours");
    expect(dipWarning({ ...base, franchiseSignedDate: "2026-03-21" })).toBeNull();
    expect(dipWarning({ ...base, entryFeePaidDate: "2026-03-05" })).toContain("20 jours");
    expect(
      dipWarning({ ...base, dipDate: null, entryFeePaidDate: "2026-03-05" })
    ).toContain("DIP");
  });
});

describe("opérations et créneaux", () => {
  const op = { startDate: "2026-03-10", endDate: "2026-03-20", isCancelled: false };

  it("état dérivé des dates", () => {
    expect(operationStatus(op, "2026-03-09")).toBe("A_VENIR");
    expect(operationStatus(op, "2026-03-20")).toBe("EN_COURS");
    expect(operationStatus(op, "2026-03-21")).toBe("TERMINEE");
    expect(operationStatus({ ...op, endDate: null }, "2027-01-01")).toBe("EN_COURS");
    expect(operationStatus({ ...op, isCancelled: true }, "2026-03-15")).toBe("ANNULEE");
  });

  it("durées et chevauchements, fermeture après minuit comprise", () => {
    expect(shiftMinutes("18:00", "01:30")).toBe(450);
    expect(formatHours(450)).toBe("7 h 30");
    const a = { startTime: "10:00", endTime: "14:00" };
    expect(shiftsOverlap(a, { startTime: "14:00", endTime: "18:00" })).toBe(false);
    expect(shiftsOverlap(a, { startTime: "13:00", endTime: "18:00" })).toBe(true);
    expect(() => shiftMinutes("10:00", "10:00")).toThrow();
    expect(() => shiftMinutes("25:00", "10:00")).toThrow();
  });
});
