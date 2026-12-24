// Import de la mercuriale DPS (étape 63) : articles et tarifs par dépôt.
// Rejouable : un réimport du même fichier ne crée rien et n'ajoute aucun tarif.

import { and, desc, eq, lte } from "drizzle-orm";

import { depots, ingredientPrices, ingredients } from "@/db/schema";
import { assertCan } from "@/lib/authz/guards";
import type { SessionUser } from "@/lib/auth/session";
import { todayParis } from "@/lib/dates";
import { db } from "@/lib/db/client";
import { auditedInsert, auditedUpdate } from "@/lib/db/audited";
import { toTenThousandths } from "@/lib/foodcost";
import type { MercurialeArticle } from "@/lib/import/mercuriale";
import { setPackaging } from "@/services/foodcost.service";
import { createVersion } from "@/services/mercuriale.service";

export type MercurialeReport = {
  created: number;
  updated: number;
  prices: number;
  withoutPrice: number;
  // Articles au colis dont la contenance reste à saisir.
  withoutPack: number;
  depots: number;
  warnings: string[];
};

export async function importMercuriale(
  actor: SessionUser,
  input: {
    articles: MercurialeArticle[];
    // null = tous les dépôts actifs.
    depotId: string | null;
    effectiveDate: string;
    fileName?: string;
  }
): Promise<MercurialeReport> {
  assertCan(actor, "supply:write");
  assertCan(actor, "foodcost:write");

  let targets = await db.query.depots.findMany({
    where: input.depotId
      ? eq(depots.id, input.depotId)
      : eq(depots.isActive, true),
  });
  if (targets.length === 0) {
    if (input.depotId) throw new Error("Dépôt introuvable.");
    targets = [
      await auditedInsert({ id: actor.id }, depots, {
        code: "DPS-MARKET",
        name: "DPS Market",
        isCentral: true,
      }),
    ];
  }

  // Une version avant et après : on peut toujours revenir en arrière.
  const source = input.fileName ? ` de ${input.fileName}` : "";
  await createVersion(actor, `Avant l'import${source}`);

  const existing = await db.query.ingredients.findMany();
  const byName = new Map(existing.map((a) => [a.name.toLowerCase(), a]));
  // La référence ne sert à reconnaître un article que si elle est unique,
  // dans le fichier comme dans la base.
  const unique = <T extends { reference: string | null }>(list: T[]) => {
    const counts = new Map<string, number>();
    for (const item of list) {
      if (item.reference) {
        counts.set(item.reference, (counts.get(item.reference) ?? 0) + 1);
      }
    }
    return new Set([...counts].filter(([, n]) => n === 1).map(([ref]) => ref));
  };
  const fileRefs = unique(input.articles);
  const dbRefs = unique(existing);
  const byReference = new Map(
    existing
      .filter((a) => a.reference && dbRefs.has(a.reference))
      .map((a) => [a.reference, a])
  );

  const report: MercurialeReport = {
    created: 0,
    updated: 0,
    prices: 0,
    withoutPrice: 0,
    withoutPack: 0,
    depots: targets.length,
    warnings: [],
  };
  const used = new Set<string>();

  for (const row of input.articles) {
    let article =
      byName.get(row.name.toLowerCase()) ??
      (row.reference && fileRefs.has(row.reference)
        ? byReference.get(row.reference)
        : undefined);
    if (article && used.has(article.id)) article = undefined;

    const details = {
      reference: row.reference,
      range: row.range,
      supplierLabel: row.supplierLabel,
    };
    if (!article) {
      article = await auditedInsert({ id: actor.id }, ingredients, {
        ...details,
        name: row.name,
        unit: row.unit,
        category: row.category,
        packQuantity: row.pack?.quantity ?? null,
        packUnit: row.pack?.unit ?? null,
      });
      report.created++;
    } else {
      const renamed =
        article.reference !== details.reference ||
        article.range !== details.range ||
        article.supplierLabel !== details.supplierLabel;
      // La famille, l'unité et l'état (arrêté / remplacé) restent ceux du CRM.
      if (renamed) {
        await auditedUpdate({ id: actor.id }, ingredients, article.id, details);
      }
      // Une contenance déduite du nom ne remplace jamais une saisie du CRM.
      const current = article.packQuantity;
      const repack =
        row.pack &&
        article.unit === "COLIS" &&
        (!current ||
          (row.packFromFile &&
            (toTenThousandths(current) !== toTenThousandths(row.pack.quantity) ||
              article.packUnit !== row.pack.unit)));
      if (repack) {
        try {
          await setPackaging(actor, article.id, row.pack);
        } catch (error) {
          report.warnings.push((error as Error).message);
        }
      }
      if (renamed || repack) report.updated++;
    }
    used.add(article.id);
    if (article.unit === "COLIS" && !row.pack && !article.packQuantity) {
      report.withoutPack++;
    }

    if (!row.price) {
      report.withoutPrice++;
      continue;
    }
    // Un prix au colis écrit sur un article compté au kilo fausserait le
    // Food Cost : on le laisse à corriger à la main.
    if (article.unit !== row.unit) {
      report.warnings.push(
        `« ${article.name} » existe déjà avec une autre unité : prix non importé.`
      );
      continue;
    }
    for (const depot of targets) {
      const current = await db.query.ingredientPrices.findFirst({
        where: and(
          eq(ingredientPrices.ingredientId, article.id),
          eq(ingredientPrices.depotId, depot.id),
          lte(ingredientPrices.effectiveDate, input.effectiveDate)
        ),
        orderBy: [desc(ingredientPrices.effectiveDate)],
      });
      if (
        current &&
        toTenThousandths(current.pricePerUnit) === toTenThousandths(row.price)
      ) {
        continue;
      }
      if (current?.effectiveDate === input.effectiveDate) {
        await auditedUpdate({ id: actor.id }, ingredientPrices, current.id, {
          pricePerUnit: row.price,
        });
      } else {
        await auditedInsert({ id: actor.id }, ingredientPrices, {
          ingredientId: article.id,
          depotId: depot.id,
          pricePerUnit: row.price,
          effectiveDate: input.effectiveDate,
        });
      }
      report.prices++;
    }
  }

  const today = todayParis();
  await createVersion(
    actor,
    `Import${source}`,
    input.effectiveDate > today ? input.effectiveDate : today
  );

  return report;
}
