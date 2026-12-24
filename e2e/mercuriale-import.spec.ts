import { expect, test } from "@playwright/test";

import { ACCOUNTS, login } from "./fixtures/auth";

// Import de la mercuriale DPS (étape 63).
test("le fichier DPS ajoute les articles, leurs prix et leur contenance", async ({ page }) => {
  await login(page, ACCOUNTS.appro);
  await page.goto("/achats/mercuriale");
  await page.getByTestId("import-mercuriale-button").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Fichier").setInputFiles({
    name: "mercuriale.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "Gamme;Code;Produit;Désignation DPS;Prix d'achat HT retenu (€)\n" +
        "Sauces & condiments;ART-E2E;SAUCE IMPORT E2E BIBERON 900ML;SAUCE DPS;3,79\n"
    ),
  });
  await dialog.getByRole("button", { name: "Importer", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const row = page
    .getByTestId("mercuriale-table")
    .getByRole("row")
    .filter({ hasText: "SAUCE IMPORT E2E" })
    .first();
  await expect(row).toContainText("3,79 € / colis");
  await expect(row).toContainText("ART-E2E");
  // Contenance lue dans le nom, puis prix au litre.
  await expect(row).toContainText("colis de 0,9 L");
  await expect(row).toContainText("4,2111 € / L");

  // Fiche complète : contenance, désignation et prix en une fois.
  await row.getByRole("button", { name: "Modifier" }).click();
  await dialog.getByLabel("Quantité par colis").fill("1");
  await dialog.getByLabel("Gamme").fill("Sauces E2E");
  await dialog.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row).toContainText("3,79 € / L");
  await expect(row).toContainText("Sauces E2E");

  await row.getByRole("button", { name: "Modifier" }).click();
  await dialog.getByLabel("Nouveau prix (€)").fill("4,5");
  await dialog.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row).toContainText("4,50 € / colis");

  // Fiche produit : tarif, courbe et historique.
  await row.getByRole("link", { name: /SAUCE IMPORT E2E/ }).click();
  await expect(page.getByTestId("current-price").first()).toContainText("4,50 €");
  await expect(page.getByTestId("price-chart")).toBeVisible();
  await expect(page.getByTestId("price-history")).toContainText("4,50 €");

  // Versions : l'import en a enregistré une, avec l'ancien prix.
  await page.getByRole("link", { name: "Versions", exact: true }).click();
  const imported = page
    .getByTestId("versions-table")
    .getByRole("row")
    .filter({ hasText: "Import de mercuriale.csv" })
    .filter({ hasNotText: "Avant" });
  await imported.getByRole("link", { name: "Écarts" }).click();
  await expect(
    page.getByTestId("version-diff").getByRole("row", { name: /SAUCE IMPORT E2E/ }).first()
  ).toContainText("4,50 €");

  await page.getByRole("link", { name: "Versions", exact: true }).click();
  const download = page.waitForEvent("download");
  await imported.getByRole("link", { name: "Excel" }).click();
  expect((await download).suggestedFilename()).toMatch(/^mercuriale-version-\d+\.xlsx$/);

  await imported.getByRole("button", { name: "Rétablir les prix" }).click();
  await dialog.getByRole("button", { name: "Rétablir", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId("versions-table")).toContainText("Avant retour aux prix");
  await page.getByRole("main").getByRole("link", { name: "Mercuriale", exact: true }).click();
  await expect(row).toContainText("3,79 € / colis");
});
