import { expect, test } from "@playwright/test";

import { ACCOUNTS, login } from "./fixtures/auth";

// Recherche dans le menu et dans les listes (étape 65).

test("retrouver un module depuis le menu, même replié", async ({ page }) => {
  await login(page, ACCOUNTS.admin);
  const search = page.getByLabel("Rechercher un module");
  const results = page.getByTestId("menu-search-results");

  await search.fill("mercuriale");
  await expect(
    results.getByRole("link", { name: /DPS Market et mercuriale/ })
  ).toBeVisible();

  // Sans accent, et une activité de pôle absente du menu de la direction.
  await search.fill("activation restaurants");
  await results.getByRole("link", { name: /^Restaurants/ }).click();
  await page.waitForURL("**/livraison/restaurants");
  await expect(search).toHaveValue("");

  await search.fill("zzzz");
  await expect(results).toContainText("Aucun module trouvé");
});

test("un franchisé ne trouve que ses modules", async ({ page }) => {
  await login(page, ACCOUNTS.franchise);
  await page.getByLabel("Rechercher un module").fill("mercuriale");
  await expect(page.getByTestId("menu-search-results")).toContainText(
    "Aucun module trouvé"
  );
});

test("filtrer une longue liste", async ({ page }) => {
  await login(page, ACCOUNTS.appro);
  await page.goto("/appro");
  await page.goto("/appro/articles");
  // La recherche n'apparaît qu'au-delà de quelques lignes : on les crée.
  for (let i = 1; i <= 9; i++) {
    await page.getByTestId("new-article-button").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Nom").fill(`Recherche E2E ${i}`);
    await dialog.getByRole("button", { name: "Ajouter l'article" }).click();
    await expect(dialog).toHaveCount(0);
  }
  const table = page.getByTestId("articles-table");
  await page.getByLabel("Rechercher dans la liste").fill("e2e recherche 7");
  await expect(table.getByRole("row", { name: /Recherche E2E 7/ })).toBeVisible();
  await expect(table.getByRole("row", { name: /Recherche E2E 3/ })).toBeHidden();
  await page.getByLabel("Rechercher dans la liste").fill("introuvable");
  await expect(page.getByText("Aucun résultat pour")).toBeVisible();
});
