import { expect, test, type Page } from "@playwright/test";

import { APPRO_REFERENTIAL } from "../src/lib/appro-referential";
import { ACCOUNTS, login } from "./fixtures/auth";

// Pôle Fournisseurs & livraison (étape 62).

const nav = (page: Page) => page.getByRole("navigation");
const group = (page: Page, title: string) =>
  nav(page)
    .locator("details")
    .filter({ has: page.locator(`summary > span:text-is("${title}")`) });

async function openGroup(page: Page, title: string) {
  const details = group(page, title);
  if ((await details.getAttribute("open")) === null) {
    await details.locator("summary").click();
  }
  return details;
}

const dialog = (page: Page) => page.getByRole("dialog");
async function submit(page: Page, name: string) {
  await dialog(page).getByRole("button", { name, exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
}

test("le menu du pôle reprend les 27 activités et chacune ouvre son écran", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await login(page, ACCOUNTS.appro);

  const titles = await nav(page).locator("summary").allInnerTexts();
  expect(titles.map((t) => t.trim())).toEqual([
    ...APPRO_REFERENTIAL.map((b) => b.title),
    "Autres modules",
  ]);

  const main = page.getByRole("main");
  for (const block of APPRO_REFERENTIAL) {
    for (const task of block.sections.flatMap((s) => s.tasks)) {
      const name = `${task.code} · ${task.label}`;
      const details = await openGroup(page, block.title);
      await details.getByRole("link", { name, exact: true }).click();
      const path = task.href.split("?")[0];
      await page.waitForURL((url) => url.pathname === path);
      await expect(
        group(page, block.title).getByRole("link", { name, exact: true }),
        task.code
      ).toHaveAttribute("aria-current", "page");
      await expect(main.getByRole("heading", { level: 1 }), task.code).toBeVisible();
      await expect(main, task.code).not.toContainText("Accès refusé");
    }
  }
});

test("article, commande livrée, inventaire et rupture", async ({ page }) => {
  await login(page, ACCOUNTS.appro);

  await page.goto("/appro/articles");
  await page.getByTestId("new-article-button").click();
  await dialog(page).getByLabel("Nom").fill("Sac kraft E2E");
  await dialog(page).getByLabel("Famille").selectOption("EMBALLAGE");
  await submit(page, "Ajouter l'article");
  await expect(page.getByTestId("articles-table")).toContainText("Sac kraft E2E");

  await page.goto("/appro/commandes?categorie=EMBALLAGE");
  await page.getByTestId("new-order-button").click();
  await dialog(page).getByLabel("Quantité Sac kraft E2E").fill("12,5");
  await submit(page, "Enregistrer la commande");
  const orders = page.getByTestId("orders-table");
  await expect(orders).toContainText("Sac kraft E2E × 12,5");
  await orders.getByLabel("Statut de la commande").selectOption("LIVREE");
  await orders.getByRole("button", { name: "OK" }).click();
  await expect(orders).toContainText("Livrée le");

  await page.goto("/appro/inventaires");
  await page.getByTestId("new-round-button").click();
  await dialog(page).getByLabel("Titre").fill("Inventaire E2E");
  await dialog(page).getByLabel("Sac kraft E2E").check();
  await submit(page, "Lancer l'inventaire");
  await page.getByRole("link", { name: "Inventaire E2E" }).click();
  const card = page.getByTestId("count-DPS-LYON");
  await card.getByLabel("Quantité Sac kraft E2E").fill("40");
  await card.getByRole("button", { name: "Enregistrer le comptage" }).click();
  await expect(card).toContainText("Compté le");
  await page.goto("/appro/inventaires?vue=stocks");
  await expect(page.getByTestId("stocks-table")).toContainText("Sac kraft E2E");

  await page.goto("/appro/ruptures");
  await page.getByTestId("new-stockout-button").click();
  await dialog(page).getByLabel("Article").selectOption({ label: "Sac kraft E2E" });
  await submit(page, "Signaler");
  const stockouts = page.getByTestId("stockouts-table");
  await stockouts.getByRole("button", { name: "Résolue" }).click();
  await expect(stockouts).toContainText("Résolue le");
});

test("restaurant activé, performances et reporting direction", async ({ page }) => {
  await login(page, ACCOUNTS.appro);

  await page.goto("/livraison/restaurants");
  await page.getByTestId("status-BM-001-DELIVEROO").click();
  await dialog(page).getByLabel("Statut").selectOption("ACTIF");
  await submit(page, "Enregistrer");
  await expect(page.getByTestId("status-BM-001-DELIVEROO")).toContainText("Actif");

  await page.goto("/livraison/performances");
  await page.getByTestId("new-stat-button").click();
  await dialog(page).getByLabel("Restaurant").selectOption({ index: 1 });
  const today = new Date().toISOString().slice(0, 10);
  await dialog(page).getByLabel("Semaine du").fill(`${today.slice(0, 7)}-15`);
  await dialog(page).getByLabel("Chiffre d'affaires (€)").fill("1234,50");
  await dialog(page).getByLabel("Commandes").fill("80");
  await submit(page, "Enregistrer");
  await expect(page.getByTestId("performance-table")).toContainText("80");

  await page.goto("/appro/reporting");
  await expect(page.getByTestId("reporting-platforms")).toContainText("Deliveroo");
});

test("le franchisé n'a pas accès au pôle", async ({ page }) => {
  await login(page, ACCOUNTS.franchise);
  await page.goto("/appro");
  await expect(page.getByTestId("access-denied")).toBeVisible();
  await page.goto("/livraison/contrats");
  await expect(page.getByTestId("access-denied")).toBeVisible();
});
