import { expect, test } from "@playwright/test";

import { ACCOUNTS, login } from "./fixtures/auth";

// Modules métier de l'arborescence DG (étape 55).

test("direction : accord transactionnel validé et suivi", async ({ page }) => {
  await login(page, ACCOUNTS.direction);
  await page.goto("/juridique?type=ACCORD_TRANSACTIONNEL");
  await page.getByTestId("new-legal-case").click();
  await page.getByLabel("Objet").fill("Échéancier redevances (e2e)");
  await page.getByLabel("Partie adverse / tiers").fill("SARL Essai");
  await page.getByLabel("Montant en jeu (€)").fill("2500,00");
  await page.getByRole("button", { name: "Créer le dossier" }).click();
  await expect(page.getByTestId("legal-table")).toContainText(
    "Échéancier redevances (e2e)"
  );

  await page
    .getByRole("row", { name: /Échéancier redevances \(e2e\)/ })
    .getByRole("link")
    .click();
  await expect(page.getByTestId("legal-status")).toHaveText("À valider");
  await page.getByTestId("agreement-approve").click();
  await expect(page.getByTestId("legal-status")).toHaveText("En cours");
  await expect(page.getByTestId("legal-events")).toContainText(
    "Accord validé par la direction."
  );
});

test("animation : visite mystère et note basses → franchisé en alerte", async ({
  page,
}) => {
  await login(page, ACCOUNTS.animateur);
  await page.goto("/reseau/visites-mystere");
  await page.getByTestId("new-mystery-visit").click();
  await page.getByLabel("Boutique", { exact: true }).selectOption({ index: 1 });
  await page.getByLabel("Note /100").fill("41");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByTestId("mystery-table")).toContainText("41/100");

  await page.goto("/reseau/notes-clients");
  await page.getByTestId("new-rating").click();
  await page.getByLabel("Boutique", { exact: true }).selectOption({ index: 1 });
  await page.getByLabel("Note /5").fill("3,1");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByTestId("ratings-summary")).toContainText("3,10/5");

  await page.goto("/reseau/alertes-franchises");
  await expect(page.getByTestId("store-alerts-table")).toContainText(
    "Visite mystère à 41/100"
  );
  await expect(page.getByTestId("store-alerts-table")).toContainText(
    "Note clients 3,10/5"
  );
});

test("direction : go / no go, déréférencement, outil et rubrique", async ({
  page,
}) => {
  await login(page, ACCOUNTS.direction);

  await page.goto("/developpement/sites");
  const site = page.getByRole("row", { name: /12 rue de la République/ });
  await site.getByRole("button", { name: "Go", exact: true }).click();
  await expect(site).toHaveCount(0);
  await page.goto("/developpement/decisions");
  const decision = page.getByRole("row", { name: /12 rue de la République/ });
  await expect(decision).toContainText("Go");
  // Retour à l'étude : les autres parcours retrouvent le local tel quel.
  await decision.getByRole("button", { name: "Remettre à l'étude" }).click();
  await expect(decision).toHaveCount(0);

  await page.goto("/fournisseurs/dereferencements");
  await page.getByTestId("new-delisting").click();
  await page.getByLabel("Fournisseur", { exact: true }).fill("Sauces E2E");
  await page.getByLabel("Motif").fill("Qualité irrégulière");
  await page
    .getByRole("button", { name: "Transmettre à la direction" })
    .click();
  const delisting = page.getByRole("row", { name: /Sauces E2E/ });
  await delisting.getByRole("button", { name: "Valider" }).click();
  await expect(delisting).toContainText("Validé");

  await page.goto("/outils/pos-kds");
  const tool = page.getByTestId("tool-row-BM-001");
  await tool.getByRole("button", { name: "Modifier" }).click();
  await page.getByLabel("Déploiement").selectOption("EQUIPE");
  await page.getByLabel("Fournisseur").fill("Caisse E2E");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(tool).toContainText("Équipée");

  await page.goto("/documents/rubrique/manuel-savoir-faire");
  await expect(page).toHaveURL(/\/documents\?dossier=/);
  await expect(page.getByRole("main")).toContainText(
    "Manuel du savoir-faire BIG M"
  );
});

test("les modules DG sont fermés au franchisé", async ({ page }) => {
  await login(page, ACCOUNTS.franchise);
  for (const path of [
    "/juridique",
    "/reseau/alertes-franchises",
    "/fournisseurs/incidents",
    "/outils/fidelite",
    "/developpement/sites",
  ]) {
    await page.goto(path);
    await expect(page.getByText("Accès refusé")).toBeVisible();
  }
});
