// Modules métier de l'arborescence DG (étape 55) : juridique, réseau en
// exploitation, fournisseurs, outils digitaux, plans d'ouverture, sites et
// vues filtrées des modules existants.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { db, pool } from "@/lib/db/client";
import {
  documentFolders,
  exchanges,
  ingredientPrices,
  ingredients,
  notifications,
  premises,
} from "@/db/schema";
import type { SessionUser } from "@/lib/auth/session";
import { ForbiddenError } from "@/lib/authz/guards";
import { listInvoices } from "@/services/acct-invoices.service";
import { listContracts } from "@/services/contracts.service";
import {
  countPendingValidations,
  listDgAlerts,
  listPendingValidations,
} from "@/services/dg.service";
import { getToolBoard, setStoreTool } from "@/services/digital-tools.service";
import {
  deleteFolder,
  ensureSystemFolder,
} from "@/services/documents.service";
import { listExchanges } from "@/services/exchanges.service";
import {
  addOpeningPlan,
  decideOpeningPlan,
  listOpeningPlans,
} from "@/services/opening-plans.service";
import { createProject } from "@/services/openings.service";
import {
  addLegalEvent,
  createLegalCase,
  decideAgreement,
  getLegalCase,
  listLegalCases,
  updateLegalCase,
} from "@/services/legal.service";
import {
  createCustomerRating,
  createMysteryVisit,
  listStoreAlerts,
} from "@/services/network-quality.service";
import {
  decideSite,
  listSiteDecisions,
  listSitesUnderStudy,
  reopenSite,
} from "@/services/premises.service";
import {
  createDelisting,
  createIncident,
  decideDelisting,
  getMercuriale,
  listIncidents,
  updateIncident,
} from "@/services/suppliers.service";
import { resetDb } from "./setup/reset-db";
import {
  createTestAcctInvoice,
  createTestAcctStructure,
  createTestContract,
  createTestDepot,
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

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetDb();
});

describe("juridique", () => {
  const base = {
    title: "Loyers impayés",
    storeId: null,
    counterparty: "SARL Martin",
    amount: "1500.00",
    openedOn: "2026-10-01",
    dueDate: "2026-11-01",
    description: null,
  };

  it("un accord naît à valider, la direction tranche et l'auteur est notifié", async () => {
    const compta = await makeUser("COMPTABILITE");
    const direction = await makeUser("DIRECTION");
    const row = await createLegalCase(compta, {
      ...base,
      type: "ACCORD_TRANSACTIONNEL",
    });
    expect(row.status).toBe("A_VALIDER");

    // Tant qu'il n'est pas validé, il ne se modifie pas.
    await expect(
      updateLegalCase(compta, row.id, { ...base, status: "CLOS" })
    ).rejects.toThrow("validation");
    await expect(decideAgreement(compta, row.id, true)).rejects.toThrow(
      ForbiddenError
    );

    await decideAgreement(direction, row.id, true);
    const detail = await getLegalCase(compta, row.id);
    expect(detail?.status).toBe("EN_COURS");
    expect(detail?.validatedBy?.lastName).toBe(direction.lastName);
    expect(detail?.events).toHaveLength(1);

    const inbox = await db.query.notifications.findMany({
      where: eq(notifications.userId, compta.id),
    });
    expect(inbox).toHaveLength(1);
  });

  it("filtres par type et « ouverts », clôture datée, fermé à l'animation", async () => {
    const compta = await makeUser("COMPTABILITE");
    const mise = await createLegalCase(compta, {
      ...base,
      type: "MISE_EN_DEMEURE",
    });
    await createLegalCase(compta, { ...base, type: "PROCEDURE_COLLECTIVE" });
    await addLegalEvent(compta, mise.id, {
      eventDate: "2026-10-05",
      note: "Courrier envoyé",
    });
    const closed = await updateLegalCase(compta, mise.id, {
      ...base,
      status: "CLOS",
    });
    expect(closed.closedOn).not.toBeNull();

    expect(await listLegalCases(compta, { openOnly: true })).toHaveLength(1);
    expect(
      await listLegalCases(compta, { type: "MISE_EN_DEMEURE" })
    ).toHaveLength(1);
    await expect(
      listLegalCases(await makeUser("ANIMATION"))
    ).rejects.toThrow(ForbiddenError);
  });
});

describe("réseau en exploitation", () => {
  it("cumule les motifs d'alerte d'une franchise, ignore les boutiques saines", async () => {
    const animation = await makeUser("ANIMATION");
    const weak = await createTestStore({ name: "Fragile" });
    const fine = await createTestStore({ name: "Saine" });
    const structure = await createTestAcctStructure({ storeId: weak.id });
    await createTestAcctInvoice(structure.id, { status: "IMPAYEE" });

    await createMysteryVisit(animation, {
      storeId: weak.id,
      visitDate: "2026-10-01",
      score: "90.00",
      comment: null,
      file: null,
    });
    // La visite la plus récente fait foi.
    await createMysteryVisit(animation, {
      storeId: weak.id,
      visitDate: "2026-11-01",
      score: "55.00",
      comment: null,
      file: null,
    });
    await createCustomerRating(animation, {
      storeId: weak.id,
      source: "GOOGLE",
      rating: "3.40",
      reviewCount: 120,
      recordedOn: "2026-11-02",
      comment: null,
    });
    await createCustomerRating(animation, {
      storeId: fine.id,
      source: "GOOGLE",
      rating: "4.60",
      reviewCount: null,
      recordedOn: "2026-11-02",
      comment: null,
    });

    const alerts = await listStoreAlerts(animation);
    expect(alerts.map((a) => a.name)).toEqual(["Fragile"]);
    expect(alerts[0].reasons.map((r) => r.kind).sort()).toEqual([
      "IMPAYE",
      "MYSTERE",
      "NOTE",
    ]);
  });

  it("borne les notes et refuse la saisie hors droits", async () => {
    const animation = await makeUser("ANIMATION");
    const store = await createTestStore();
    const input = {
      storeId: store.id,
      visitDate: "2026-10-01",
      comment: null,
      file: null,
    };
    await expect(
      createMysteryVisit(animation, { ...input, score: "101" })
    ).rejects.toThrow("entre 0 et 100");
    await expect(
      createMysteryVisit(await makeUser("COMMUNICATION"), {
        ...input,
        score: "80",
      })
    ).rejects.toThrow(ForbiddenError);
  });
});

describe("fournisseurs", () => {
  it("incident : résolution obligatoire pour clore", async () => {
    const animation = await makeUser("ANIMATION");
    const incident = await createIncident(animation, {
      supplierName: "DPS Market",
      storeId: null,
      category: "LIVRAISON",
      severity: "CRITIQUE",
      occurredOn: "2026-11-01",
      description: "Livraison absente",
      file: null,
    });
    await expect(
      updateIncident(animation, incident.id, {
        status: "RESOLU",
        resolution: null,
      })
    ).rejects.toThrow("résolution");
    await updateIncident(animation, incident.id, {
      status: "RESOLU",
      resolution: "Avoir reçu",
    });
    expect(await listIncidents(animation, { openOnly: true })).toHaveLength(0);
  });

  it("déréférencement : la direction décide une seule fois", async () => {
    const animation = await makeUser("ANIMATION");
    const direction = await makeUser("DIRECTION");
    const row = await createDelisting(animation, {
      supplierName: "Sauces SA",
      productName: "Sauce blanche",
      reason: "Qualité irrégulière",
      replacement: null,
      effectiveOn: null,
    });
    expect(row.status).toBe("A_VALIDER");
    await expect(decideDelisting(animation, row.id, true)).rejects.toThrow(
      ForbiddenError
    );
    const decided = await decideDelisting(direction, row.id, true);
    expect(decided.status).toBe("VALIDE");
    await expect(decideDelisting(direction, row.id, false)).rejects.toThrow(
      "déjà été traitée"
    );
  });

  it("mercuriale : tarif en vigueur et évolution, tarifs futurs ignorés", async () => {
    const direction = await makeUser("DIRECTION");
    const depot = await createTestDepot();
    const [poulet] = await db
      .insert(ingredients)
      .values({ name: "Poulet", unit: "KG" })
      .returning();
    for (const [price, effectiveDate] of [
      ["5.0000", "2026-01-01"],
      ["5.5000", "2026-06-01"],
      ["9.0000", "2027-06-01"],
    ]) {
      await db.insert(ingredientPrices).values({
        ingredientId: poulet.id,
        depotId: depot.id,
        pricePerUnit: price,
        effectiveDate,
      });
    }
    const [line] = await getMercuriale(direction, "2026-12-01");
    expect(line.price).toBe("5.5000");
    expect(line.previousPrice).toBe("5.0000");
    expect(line.changePct).toBe(10);
  });
});

describe("outils, sites et rubriques", () => {
  it("déploiement d'un outil : création puis mise à jour de la même ligne", async () => {
    const direction = await makeUser("DIRECTION");
    const store = await createTestStore();
    const input = {
      storeId: store.id,
      tool: "POS_KDS" as const,
      provider: "Innovorder",
      installedOn: null,
      notes: null,
    };
    await setStoreTool(direction, { ...input, status: "PLANIFIE" });
    await setStoreTool(direction, { ...input, status: "EQUIPE" });
    const board = await getToolBoard(direction, "POS_KDS");
    expect(board.equipped).toBe(1);
    expect(board.planned).toBe(0);
    await expect(
      setStoreTool(await makeUser("ANIMATION"), {
        ...input,
        status: "EQUIPE",
      })
    ).rejects.toThrow(ForbiddenError);
  });

  it("go / no go : réservé à la direction, réversible", async () => {
    const dev = await makeUser("DEVELOPPEMENT");
    const direction = await makeUser("DIRECTION");
    const [site] = await db
      .insert(premises)
      .values({ address: "1 rue de Test", city: "Lyon" })
      .returning();
    await expect(decideSite(dev, site.id, "GO", null)).rejects.toThrow(
      ForbiddenError
    );
    const decided = await decideSite(direction, site.id, "NO_GO", "Loyer trop élevé");
    expect(decided.status).toBe("ECARTE");
    expect(await listSitesUnderStudy(dev)).toHaveLength(0);
    expect(await listSiteDecisions(dev)).toHaveLength(1);
    await reopenSite(direction, site.id);
    expect(await listSitesUnderStudy(dev)).toHaveLength(1);
  });

  it("rubrique système : créée une fois, non supprimable", async () => {
    const direction = await makeUser("DIRECTION");
    const animation = await makeUser("ANIMATION");
    expect(await ensureSystemFolder(animation, "manuel-savoir-faire")).toBeNull();
    const id = await ensureSystemFolder(direction, "manuel-savoir-faire");
    expect(await ensureSystemFolder(animation, "manuel-savoir-faire")).toBe(id);
    expect(await db.select().from(documentFolders)).toHaveLength(1);
    await expect(deleteFolder(direction, id!)).rejects.toThrow("arborescence");
  });
});

describe("plans d'ouverture", () => {
  it("versionne par type, la direction valide ou refuse avec motif", async () => {
    const dev = await makeUser("DEVELOPPEMENT");
    const direction = await makeUser("DIRECTION");
    const store = await createTestStore({ status: "EN_PROJET" });
    const project = await createProject(dev, {
      storeId: store.id,
      targetOpeningDate: null,
      notes: null,
    });
    const input = {
      projectId: project.id,
      kind: "CUISINE" as const,
      title: "Implantation cuisine",
      file: new File(["plan"], "cuisine.pdf", { type: "application/pdf" }),
    };
    const first = await addOpeningPlan(dev, input);
    const second = await addOpeningPlan(dev, input);
    expect([first.version, second.version]).toEqual([1, 2]);

    await expect(decideOpeningPlan(dev, first.id, true, null)).rejects.toThrow(
      ForbiddenError
    );
    await expect(
      decideOpeningPlan(direction, first.id, false, null)
    ).rejects.toThrow("motif");
    await decideOpeningPlan(direction, first.id, false, "Hotte mal placée");
    await decideOpeningPlan(direction, second.id, true, null);

    const rows = await listOpeningPlans(dev);
    expect(rows.map((r) => r.status).sort()).toEqual(["REFUSE", "VALIDE"]);
    expect(rows[0].attachments).toHaveLength(1);
    expect(await listOpeningPlans(dev, { pendingOnly: true })).toHaveLength(0);
  });
});

describe("tableau de bord DG", () => {
  const items = (sections: { key: string; items: { title: string }[] }[]) =>
    Object.fromEntries(
      sections.filter((s) => s.items.length > 0).map((s) => [s.key, s.items])
    );

  it("« À valider » regroupe les décisions en attente, direction seule", async () => {
    const direction = await makeUser("DIRECTION");
    const compta = await makeUser("COMPTABILITE");
    const animation = await makeUser("ANIMATION");
    await createLegalCase(compta, {
      type: "ACCORD_TRANSACTIONNEL",
      title: "Échéancier",
      storeId: null,
      counterparty: null,
      amount: null,
      openedOn: "2026-10-01",
      dueDate: null,
      description: null,
    });
    await createDelisting(animation, {
      supplierName: "Sauces SA",
      productName: null,
      reason: "Qualité",
      replacement: null,
      effectiveOn: null,
    });
    await db.insert(premises).values([
      { address: "1 rue A", city: "Lyon" },
      { address: "2 rue B", city: "Lyon", status: "ECARTE" },
    ]);

    const pending = items(await listPendingValidations(direction));
    expect(Object.keys(pending).sort()).toEqual([
      "accords",
      "dereferencements",
      "sites",
    ]);
    expect(pending.sites).toHaveLength(1);
    expect(await countPendingValidations(direction)).toBe(3);
    await expect(listPendingValidations(compta)).rejects.toThrow(ForbiddenError);
  });

  it("« Alertes » : impayés cumulés, échéances proches, incidents critiques", async () => {
    const direction = await makeUser("DIRECTION");
    const store = await createTestStore();
    const shop = await createTestAcctStructure({ storeId: store.id });
    await createTestAcctInvoice(shop.id, {
      status: "IMPAYEE",
      amountTTC: "100.10",
    });
    await createTestAcctInvoice(shop.id, {
      status: "EN_ATTENTE",
      amountTTC: "50.20",
      dueDate: "2026-01-01",
    });
    // Pas encore échue : ne compte pas.
    await createTestAcctInvoice(shop.id, {
      status: "EN_ATTENTE",
      amountTTC: "999.00",
      dueDate: "2027-12-31",
    });
    await createTestContract(store.id, { reference: "BAIL", endDate: "2027-02-01" });
    await createTestContract(store.id, { reference: "LOIN", endDate: "2035-01-01" });
    await createIncident(direction, {
      supplierName: "DPS Market",
      storeId: null,
      category: "RUPTURE",
      severity: "CRITIQUE",
      occurredOn: "2026-11-01",
      description: "Rupture de poulet",
      file: null,
    });

    const alerts = items(await listDgAlerts(direction, "2026-12-01"));
    expect(alerts.impayes).toHaveLength(1);
    expect((alerts.impayes[0] as { detail?: string }).detail).toContain("150,30");
    expect(alerts.contrats).toHaveLength(1);
    expect(alerts.contrats[0].title).toContain("BAIL");
    expect(alerts.incidents).toHaveLength(1);
    expect(alerts.franchises).toHaveLength(1);
  });
});

describe("vues filtrées des modules existants", () => {
  it("contrats : renouvellements, avenants, résiliations", async () => {
    const direction = await makeUser("DIRECTION");
    const store = await createTestStore();
    await createTestContract(store.id, { reference: "PROCHE", endDate: "2026-03-01" });
    await createTestContract(store.id, { reference: "LOIN", endDate: "2040-01-01" });
    await createTestContract(store.id, { reference: "AV", type: "AVENANT" });
    await createTestContract(store.id, {
      reference: "FIN",
      status: "RESILIE",
      terminationDate: "2026-05-01",
    });
    const refs = async (view: "renouvellements" | "avenants" | "resiliations") =>
      (await listContracts(direction, { view })).map((c) => c.reference);
    expect(await refs("renouvellements")).toEqual(["PROCHE"]);
    expect(await refs("avenants")).toEqual(["AV"]);
    expect(await refs("resiliations")).toEqual(["FIN"]);
  });

  it("échanges : seulement les nouveaux franchisés", async () => {
    const direction = await makeUser("DIRECTION");
    const project = await createTestStore({ status: "EN_PROJET" });
    const old = await createTestStore({ openingDate: "2019-01-01" });
    for (const store of [project, old]) {
      await db.insert(exchanges).values({
        storeId: store.id,
        type: "DEMANDE",
        subject: store.name,
        createdById: direction.id,
      });
    }
    const rows = await listExchanges(direction, { newFranchiseesOnly: true });
    expect(rows.map((r) => r.subject)).toEqual([project.name]);
  });

  it("journal : impayés et facturation du réseau", async () => {
    const compta = await makeUser("COMPTABILITE");
    const shop = await createTestAcctStructure({ type: "BOUTIQUE" });
    const supplier = await createTestAcctStructure({ type: "FOURNISSEUR" });
    await createTestAcctInvoice(shop.id, { pieceNumber: "IMP", status: "IMPAYEE" });
    await createTestAcctInvoice(shop.id, {
      pieceNumber: "ECHUE",
      status: "EN_ATTENTE",
      dueDate: "2020-01-01",
    });
    await createTestAcctInvoice(shop.id, { pieceNumber: "OK", status: "PAYEE" });
    await createTestAcctInvoice(supplier.id, {
      pieceNumber: "FOUR",
      status: "PAYEE",
    });
    const unpaid = await listInvoices(compta, { unpaidOnly: true });
    expect(unpaid.map((i) => i.pieceNumber).sort()).toEqual(["ECHUE", "IMP"]);
    const network = await listInvoices(compta, { networkOnly: true });
    expect(network.map((i) => i.pieceNumber).sort()).toEqual([
      "ECHUE",
      "IMP",
      "OK",
    ]);
  });
});
