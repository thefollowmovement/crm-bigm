import { describe, expect, it } from "vitest";

import { APPRO_TASKS } from "@/lib/appro-referential";
import { ALL_PERMISSIONS, PERMISSIONS, type Permission } from "@/lib/authz/permissions";
import { parsePlatformStatsCsv } from "@/lib/csv/platform-stats-import";
import { listingIssues, platformStatus } from "@/lib/delivery";
import {
  analyseStock,
  formatQuantity,
  isOrderLate,
  previousQuarter,
  quarterOf,
  quarterRange,
  whatsappLink,
} from "@/lib/supply";

describe("référentiel Fournisseurs & livraison", () => {
  it("couvre les 27 activités, toutes accessibles au rôle APPRO", () => {
    expect(APPRO_TASKS).toHaveLength(27);
    expect(new Set(APPRO_TASKS.map((t) => t.code)).size).toBe(27);
    for (const task of APPRO_TASKS) {
      expect(ALL_PERMISSIONS).toContain(task.permission as Permission);
      expect(PERMISSIONS.APPRO.has(task.permission as Permission), task.code).toBe(true);
    }
  });
});

describe("inventaires", () => {
  const previous = { quantity: "100", countedOn: "2026-12-01" };

  it("déduit la consommation et les jours de stock", () => {
    const row = analyseStock({
      current: "60",
      countedOn: "2026-12-15",
      previous,
      received: 30_000,
      sent: 0,
    });
    expect(row.consumption).toBe(70_000);
    expect(row.anomaly).toBe(false);
    // 70 consommés en 14 jours → 60 tiennent 12 jours.
    expect(row.daysLeft).toBe(12);
  });

  it("signale un écart quand on compte plus que possible", () => {
    const row = analyseStock({
      current: "120",
      countedOn: "2026-12-15",
      previous,
      received: 0,
      sent: 0,
    });
    expect(row.anomaly).toBe(true);
    expect(row.daysLeft).toBeNull();
  });

  it("ne conclut rien sans comptage précédent", () => {
    const row = analyseStock({
      current: "12.5",
      countedOn: "2026-12-15",
      previous: null,
      received: 0,
      sent: 0,
    });
    expect(row.consumption).toBeNull();
    expect(formatQuantity("12.500")).toBe("12,5");
  });
});

describe("dates et contacts", () => {
  it("borne les trimestres", () => {
    expect(quarterOf("2026-12-23")).toBe("2026-T4");
    expect(quarterRange("2026-T1")).toEqual({ from: "2026-01-01", to: "2026-03-31" });
    expect(previousQuarter("2026-T1")).toBe("2025-T4");
    expect(() => quarterRange("2026-T5")).toThrow();
  });

  it("repère les livraisons en retard", () => {
    const today = "2026-12-23";
    expect(isOrderLate({ status: "EXPEDIEE", expectedDate: "2026-12-22" }, today)).toBe(true);
    expect(isOrderLate({ status: "LIVREE", expectedDate: "2026-12-01" }, today)).toBe(false);
    expect(isOrderLate({ status: "COMMANDEE", expectedDate: null }, today)).toBe(false);
  });

  it("construit un lien WhatsApp à partir d'un numéro français", () => {
    expect(whatsappLink("06 12 34 56 78", "Bonjour")).toBe(
      "https://wa.me/33612345678?text=Bonjour"
    );
    expect(whatsappLink("+33 6 12 34 56 78", "a")).toContain("/33612345678?");
    expect(whatsappLink(null, "a")).toBeNull();
  });
});

describe("plateformes", () => {
  it("déduit le statut d'un restaurant", () => {
    expect(platformStatus({ isActive: true, status: "SUSPENDU" })).toBe("ACTIF");
    expect(platformStatus({ isActive: false, status: "EN_ATTENTE" })).toBe("EN_ATTENTE");
    expect(platformStatus({ isActive: false, status: null })).toBe("SUSPENDU");
  });

  it("liste les incohérences d'un produit entre les canaux", () => {
    const entry = (platform: string, price: string, photoOk = true) => ({
      platform,
      price,
      isListed: true,
      photoOk,
    });
    expect(listingIssues([])).toEqual([]);
    expect(
      listingIssues([
        entry("UBER_EATS", "9.90"),
        entry("DELIVEROO", "9.90"),
        entry("APPLI_BIG_M", "9.90"),
      ])
    ).toEqual([]);
    expect(
      listingIssues([entry("UBER_EATS", "9.90"), entry("DELIVEROO", "10.50", false)])
    ).toEqual(["Absent d'un canal", "Prix différents", "Photo à mettre à jour"]);
  });

  it("lit un export CSV de performances et détaille les erreurs", () => {
    const { rows, errors } = parsePlatformStatsCsv(
      "Boutique;Plateforme;Semaine;CA;Commandes;Note;Annulations\n" +
        "BM-001;Uber Eats;14/12/2026;1 234,50;80;4,6;2\n" +
        "BM-001;Glovo;14/12/2026;10;1;;\n"
    );
    expect(rows).toEqual([
      {
        line: 2,
        storeCode: "BM-001",
        platform: "UBER_EATS",
        weekStart: "2026-12-14",
        revenue: "1234.50",
        orders: 80,
        rating: "4.60",
        cancellations: 2,
      },
    ]);
    expect(errors).toEqual([{ line: 3, message: "Ligne 3 : plateforme inconnue." }]);
    expect(parsePlatformStatsCsv("Boutique;CA\nx;1").errors[0].message).toContain(
      "Colonnes manquantes"
    );
  });
});
