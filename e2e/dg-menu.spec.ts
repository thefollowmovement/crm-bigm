import { expect, test, type Page } from "@playwright/test";

import { ACCOUNTS, login } from "./fixtures/auth";

// Menu du pôle DG (étape 56) : l'arborescence transmise par la direction.

const TREE: Record<string, string[]> = {
  "Tableau de bord": ["À valider", "Alertes", "Indicateurs"],
  "Développement réseau": ["Échanges avec les nouveaux franchisés"],
  Contrats: ["Renouvellements", "Avenants", "Résiliations"],
  Ouvertures: [
    "Plans architecte et cuisine",
    "Cahier des charges d'aménagement",
    "Visites techniques",
  ],
  "Réseau en exploitation": [
    "Visites mystère Qualimetrie",
    "Notes clients",
    "Franchisés en alerte",
  ],
  Finance: ["Redevances et avoirs", "Accords transactionnels", "Impayés"],
  Juridique: ["Mises en demeure", "Procédures collectives", "Dossiers ouverts"],
  "Achats et fournisseurs": [
    "DPS Market et mercuriale",
    "Déréférencements",
    "Incidents fournisseurs",
  ],
  "Savoir-faire et formation": [
    "Manuel du savoir-faire BIG M",
    "Cahier des charges d'aménagement",
    "Formations franchisés",
  ],
  "Outils et digital": [
    "POS / KDS",
    "App checklist d'ouverture",
    "Fidélité",
    "Menu boards",
  ],
  "Développement BIG M": ["Sites à l'étude", "Décisions go / no go"],
  // Référentiel du pôle développement (étape 61).
  "Pôle Développement": [
    "Développement",
    "Contrôle de gestion",
    "Gestion de succursales",
    "Gestion de la relation",
  ],
  // Référentiel du pôle Fournisseurs & livraison (étape 62).
  "Fournisseurs & livraison": [
    "Fournisseur DPS",
    "Plateformes de livraison",
    "Transverse",
  ],
};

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

test("direction : le menu suit l'arborescence et chaque entrée ouvre sa page", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await login(page, ACCOUNTS.direction);

  const titles = await nav(page).locator("summary").allInnerTexts();
  expect(titles.map((t) => t.replace(/\s*\d+$/, "").trim())).toEqual([
    ...Object.keys(TREE),
    "Autres modules",
  ]);

  for (const [title, labels] of Object.entries(TREE)) {
    for (const label of labels) {
      const details = await openGroup(page, title);
      const link = details.getByRole("link", { name: label });
      const href = (await link.getAttribute("href"))!;
      await link.click();
      await expect(
        page.getByRole("main").getByRole("heading", { level: 1 })
      ).toBeVisible();
      await expect(page.getByRole("main")).not.toContainText("Accès refusé");
      await page.waitForURL((url) =>
        url.pathname.startsWith(href.startsWith("/documents") ? "/documents" : href.split("?")[0])
      );
      // L'entrée choisie est celle mise en évidence.
      await expect(
        group(page, title).getByRole("link", { name: label })
      ).toHaveAttribute("aria-current", "page");
    }
  }
});

test("direction : « À valider » et « Alertes » s'affichent, « Autres modules » reste accessible", async ({
  page,
}) => {
  await login(page, ACCOUNTS.direction);
  await page.goto("/dg/a-valider");
  // Le seed laisse au moins un local sans décision.
  await expect(page.getByTestId("dg-sites")).toContainText("12 rue de la République");
  await page.goto("/dg/alertes");
  await expect(page.getByRole("heading", { name: "Alertes" })).toBeVisible();

  const others = await openGroup(page, "Autres modules");
  await others.getByRole("link", { name: "Tickets" }).click();
  await expect(page).toHaveURL(/\/tickets$/);
});

test("les autres rôles gardent leur menu et n'ont pas les pages DG", async ({
  page,
}) => {
  await login(page, ACCOUNTS.compta);
  await expect(nav(page).locator("details")).toHaveCount(0);
  await expect(nav(page).getByRole("link", { name: "Juridique" })).toBeVisible();
  await page.goto("/dg/a-valider");
  await expect(page.getByText("Accès refusé")).toBeVisible();
});
