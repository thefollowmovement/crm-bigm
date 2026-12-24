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
});
