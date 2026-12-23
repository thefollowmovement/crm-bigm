import { expect, test, type Page } from "@playwright/test";

import { DEV_REFERENTIAL } from "../src/lib/dev-referential";
import { ACCOUNTS, login } from "./fixtures/auth";

// Référentiel d'activités du pôle Développement (étapes 60 et 61).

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

test("le menu du pôle reprend les 24 tâches et chacune ouvre son écran", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await login(page, ACCOUNTS.developpement);

  const titles = await nav(page).locator("summary").allInnerTexts();
  expect(titles.map((t) => t.trim())).toEqual([
    ...DEV_REFERENTIAL.map((b) => b.title),
    "Autres modules",
  ]);

  const main = page.getByRole("main");
  for (const block of DEV_REFERENTIAL) {
    for (const task of block.sections.flatMap((s) => s.tasks)) {
      const name = `${task.code} · ${task.label}`;
      const details = await openGroup(page, block.title);
      await details.getByRole("link", { name, exact: true }).click();
      const path = task.href.split("?")[0];
      await page.waitForURL((url) =>
        url.pathname === (path.startsWith("/documents") ? "/documents" : path)
      );
      await expect(
        group(page, block.title).getByRole("link", { name, exact: true }),
        task.code
      ).toHaveAttribute("aria-current", "page");
      await expect(main.getByRole("heading", { level: 1 }), task.code).toBeVisible();
      await expect(main, task.code).not.toContainText("Accès refusé");
    }
  }
});

test("instruction d'un site : note, prévisionnel et bail", async ({ page }) => {
  await login(page, ACCOUNTS.developpement);
  await page.goto("/developpement/locaux?vue=qualification");
  await page.getByRole("link", { name: "12 rue de la République" }).click();

  for (const label of ["Flux", "Concurrence", "Zone de chalandise", "Accessibilité"]) {
    await page.getByLabel(label).selectOption("4");
  }
  await page.getByTestId("qualification-submit").click();
  await expect(page.getByTestId("site-score")).toContainText("80/100");

  await page.getByRole("link", { name: "Prévisionnel", exact: true }).click();
  await page.getByLabel("CA mensuel prévu (€)").fill("50000");
  await page.getByLabel("Food cost (% du CA)").fill("30");
  await page.getByLabel("Masse salariale mensuelle (€)").fill("14000");
  await page.getByTestId("forecast-submit").click();
  // 50000 − 15000 − (2400 + 14000) = 18600
  await expect(page.getByTestId("forecast-summary")).toContainText(/18\s?600,00/);

  await page.getByRole("link", { name: "Suivi du bail", exact: true }).click();
  await page.getByLabel("Commentaire").fill("LOI envoyée au bailleur");
  await page.getByTestId("lease-submit").click();
  await expect(page.getByTestId("lease-events")).toContainText("LOI envoyée au bailleur");
});

test("candidat franchisé : alerte sur le délai du DIP", async ({ page }) => {
  await login(page, ACCOUNTS.developpement);
  await page.goto("/developpement/prospects?vue=juridique");
  await page.getByTestId("candidates-table").getByRole("link").first().click();
  await page.getByLabel("DIP remis le").fill("2026-03-01");
  await page.getByLabel("Contrat signé le").fill("2026-03-10");
  await page.getByTestId("legal-steps-submit").click();
  await expect(page.getByTestId("dip-warning")).toContainText("loi Doubin");
});

test("promotion : mise en place sur place et sur les plateformes", async ({ page }) => {
  await login(page, ACCOUNTS.developpement);
  await page.goto("/operations?type=PROMOTION");
  await page.getByTestId("new-operation-button").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Titre").fill("Menu étudiant e2e");
  await dialog.getByRole("button", { name: "Créer l'opération" }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole("link", { name: "Menu étudiant e2e" }).click();
  await expect(page.getByTestId("operation-progress")).toContainText("0/6");
  await page.getByRole("button", { name: "Valider : Deliveroo" }).click();
  await expect(page.getByTestId("operation-progress")).toContainText("1/6");
});

test("succursales : journée, créneau, candidature et dossier disciplinaire", async ({
  page,
}) => {
  await login(page, ACCOUNTS.developpement);

  await page.goto("/succursales/performances");
  await page.getByLabel("CA du jour (€)").fill("1200");
  await page.getByLabel("Tickets").fill("96");
  await page.getByTestId("daily-stat-submit").click();
  await expect(page.getByTestId("performances-table")).toContainText("12,50");

  await page.goto("/succursales/planning");
  await page.getByLabel("Début").fill("11:00");
  await page.getByLabel("Fin").fill("15:00");
  await page.getByTestId("shift-submit").click();
  await expect(page.getByTestId("branch-planning")).toContainText("11:00–15:00");

  await page.goto("/succursales/recrutement");
  await page.getByTestId("new-opening-button").click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Intitulé du poste").fill("Équipier soir e2e");
  await dialog.getByRole("button", { name: "Ouvrir le poste" }).click();
  await expect(dialog).toHaveCount(0);
  const opening = page.getByTestId("job-opening").filter({ hasText: "Équipier soir e2e" });
  await opening.getByRole("button", { name: "Candidature" }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nom et prénom").fill("Karim Essai");
  await dialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(opening).toContainText("Karim Essai");

  await page.goto("/succursales/personnel");
  await page.getByRole("link", { name: "Louna Brigade" }).click();
  await page.getByLabel("Motif").fill("Retards répétés (e2e)");
  await page.getByTestId("disciplinary-submit").click();
  await expect(page.getByTestId("disciplinary-records")).toContainText("Retards répétés (e2e)");
});

test("les données d'équipe restent fermées aux autres pôles", async ({ page }) => {
  await login(page, ACCOUNTS.animateur);
  await page.goto("/succursales/personnel");
  await expect(page.getByText("Accès refusé")).toBeVisible();
  await page.goto("/succursales/performances");
  await expect(page.getByText("Accès refusé")).toBeVisible();
});
