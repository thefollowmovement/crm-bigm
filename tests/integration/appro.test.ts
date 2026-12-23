// Pôle Fournisseurs & livraison (étape 62).
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { db, pool } from "@/lib/db/client";
import { auditLogs, depots, storePlatforms } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/session";
import { ForbiddenError } from "@/lib/authz/guards";
import { canDownloadFile } from "@/lib/files/access";
import { getApproReporting } from "@/services/appro-reporting.service";
import * as delivery from "@/services/delivery.service";
import * as supply from "@/services/supply.service";
import { resetDb } from "./setup/reset-db";
import { createTestStore, createTestUser } from "../helpers/factories";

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

let appro: SessionUser;
let franchise: SessionUser;

beforeEach(async () => {
  await resetDb();
  appro = asSession(await createTestUser({ role: "APPRO", pole: "APPRO" }));
  franchise = asSession(await createTestUser({ role: "FRANCHISE" }));
});

afterAll(async () => {
  await pool.end();
});

async function depot(code: string, isCentral = false) {
  const [row] = await db
    .insert(depots)
    .values({ code, name: code, isCentral })
    .returning();
  return row;
}

const article = (name: string) =>
  supply.createArticle(appro, {
    name,
    unit: "PIECE",
    category: "EMBALLAGE",
    reference: null,
  });

describe("fournisseur DPS", () => {
  it("suit la consommation d'un dépôt entre deux inventaires", async () => {
    const lyon = await depot("DPS-LYON");
    const bags = await article("Sacs kraft");
    const count = async (title: string, countedOn: string, quantity: string) => {
      const round = await supply.createRound(appro, {
        title,
        dueDate: countedOn,
        ingredientIds: [bags.id],
      });
      await supply.saveCount(appro, {
        roundId: round.id,
        depotId: lyon.id,
        countedOn,
        lines: [{ ingredientId: bags.id, quantity }],
      });
      return round;
    };
    await count("Début", "2026-01-01", "100");
    const order = await supply.createOrder(appro, {
      kind: "DISPATCH",
      category: "EMBALLAGE",
      supplier: "DPS",
      depotId: lyon.id,
      campaignId: null,
      orderDate: "2026-01-05",
      expectedDate: "2026-01-08",
      notes: null,
      lines: [{ ingredientId: bags.id, quantity: "50" }],
    });
    await supply.setOrderStatus(appro, order.id, "LIVREE", "2026-01-08");
    const second = await count("Fin", "2026-01-15", "80");

    const [row] = await supply.getStockAnalysis(appro);
    expect(row).toMatchObject({ received: 50_000, consumption: 70_000, current: 80_000 });

    // Ressaisie : la quantité est remplacée, pas ajoutée.
    await supply.saveCount(appro, {
      roundId: second.id,
      depotId: lyon.id,
      countedOn: "2026-01-15",
      lines: [{ ingredientId: bags.id, quantity: "90" }],
    });
    expect((await supply.getStockAnalysis(appro))[0].consumption).toBe(60_000);
  });

  it("contrôle les commandes et le remplacement d'un article", async () => {
    const old = await article("Sac R7");
    const next = await article("Sac R8");
    const order = {
      kind: "DISPATCH" as const,
      category: "EMBALLAGE" as const,
      supplier: "DPS",
      depotId: null,
      campaignId: null,
      orderDate: "2026-01-05",
      expectedDate: null,
      notes: null,
      lines: [{ ingredientId: old.id, quantity: "5" }],
    };
    await expect(supply.createOrder(appro, order)).rejects.toThrow("dépôt destinataire");
    await expect(
      supply.createOrder(appro, { ...order, kind: "COMMANDE", lines: [] })
    ).rejects.toThrow("au moins un article");

    await supply.replaceArticle(appro, old.id, next.id);
    const rows = await supply.listArticles(appro, { includeInactive: true });
    expect(rows.find((a) => a.id === old.id)).toMatchObject({
      isActive: false,
      replacedById: next.id,
    });
    await supply.updateArticle(appro, old.id, { isActive: true });
    expect(
      (await supply.listArticles(appro)).find((a) => a.id === old.id)?.replacedById
    ).toBeNull();
  });

  it("refuse un franchisé et journalise les écritures", async () => {
    await expect(supply.listOrders(franchise)).rejects.toThrow(ForbiddenError);
    await expect(delivery.getRestaurantMatrix(franchise)).rejects.toThrow(ForbiddenError);
    const bags = await article("Sacs");
    const logs = await db.query.auditLogs.findMany({
      where: eq(auditLogs.recordId, bags.id),
    });
    expect(logs).toHaveLength(1);
  });
});

describe("plateformes de livraison", () => {
  it("active, suspend et cumule les performances d'un restaurant", async () => {
    const store = await createTestStore();
    const platform = "UBER_EATS" as const;
    await delivery.setRestaurantStatus(
      appro,
      { storeId: store.id, platform, status: "ACTIF", accountRef: "UE-1" },
      "2026-12-01"
    );
    await delivery.setRestaurantStatus(appro, {
      storeId: store.id,
      platform,
      status: "SUSPENDU",
      accountRef: "UE-1",
    });
    const [row] = await db.query.storePlatforms.findMany({
      where: eq(storePlatforms.storeId, store.id),
    });
    expect(row).toMatchObject({
      isActive: false,
      status: "SUSPENDU",
      activatedAt: "2026-12-01",
    });

    const stat = {
      line: 2,
      storeCode: store.code.toLowerCase(),
      platform,
      weekStart: "2026-12-16",
      revenue: "1000.00",
      orders: 50,
      rating: "4.50",
      cancellations: 1,
    };
    const first = await delivery.importPlatformStats(appro, [
      stat,
      { ...stat, line: 3, storeCode: "INCONNUE" },
    ]);
    expect(first).toMatchObject({ created: 1, updated: 0 });
    expect(first.errors[0]).toContain("Ligne 3");
    // Le 16 et le 14 désignent la même semaine (lundi 14) : mise à jour.
    const second = await delivery.importPlatformStats(appro, [
      { ...stat, weekStart: "2026-12-14", revenue: "1200.00" },
    ]);
    expect(second).toMatchObject({ created: 0, updated: 1 });
    const [total] = await delivery.getPerformance(appro, {
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(total).toMatchObject({ revenue: "1200.00", orders: 50, rating: "4.50" });

    await delivery.createPlatformIncident(appro, {
      storeId: store.id,
      platform,
      type: "REMBOURSEMENT",
      date: "2026-12-20",
      refundAmount: "18.90",
      description: "Commande incomplète",
    });
    const report = await getApproReporting(appro, "2026-12", "2026-12-23");
    expect(report.delivery).toMatchObject({ openIncidents: 1, refunds: "18.90" });
    expect(report.delivery?.platforms[0]).toMatchObject({
      platform,
      suspendedStores: 1,
      current: { revenue: "1200.00", orders: 50 },
    });
  });

  it("protège les documents des contrats", async () => {
    const agreement = await delivery.saveAgreement(appro, null, {
      platform: "DELIVEROO",
      status: "ACTIF",
      commissionPct: "25.00",
      bonus: null,
      conditions: null,
      startDate: "2026-01-01",
      endDate: null,
    });
    const file = {
      entityType: "PLATFORM_AGREEMENT",
      entityId: agreement.id,
    } as Parameters<typeof canDownloadFile>[1];
    expect((await canDownloadFile(appro, file)).allowed).toBe(true);
    expect((await canDownloadFile(franchise, file)).allowed).toBe(false);
  });
});
