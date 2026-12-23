import type { Metadata } from "next";
import { Plus } from "lucide-react";

import { AccessDenied } from "@/components/access-denied";
import { ActionForm, FormDialog } from "@/components/form-dialog";
import {
  Field,
  SelectField,
  TextareaField,
  selectClassName,
} from "@/components/form-fields";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader, ViewTabs } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { formatDateFr, todayParis } from "@/lib/dates";
import {
  SUPPLY_CATEGORY_LABELS,
  SUPPLY_ORDER_KIND_LABELS,
  SUPPLY_ORDER_STATUS_LABELS,
} from "@/lib/labels";
import { formatQuantity, isOrderLate } from "@/lib/supply";
import {
  listArticles,
  listCampaigns,
  listOrders,
  listSupplyDepots,
  type SupplyCategory,
} from "@/services/supply.service";

import { createOrderAction, setOrderStatusAction } from "../actions";
import { DataTable, QuantityInputs } from "../ui";

export const metadata: Metadata = { title: "Commandes & livraisons DPS" };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ categorie?: string; nature?: string }>;
}) {
  const user = await requireUser();
  if (!can(user, "supply:read")) return <AccessDenied />;

  const { categorie, nature } = await searchParams;
  const category =
    categorie && Object.hasOwn(SUPPLY_CATEGORY_LABELS, categorie)
      ? (categorie as SupplyCategory)
      : undefined;
  const kind = nature === "DISPATCH" || nature === "COMMANDE" ? nature : undefined;
  const canWrite = can(user, "supply:write");
  const [orders, depots, articles, toys, merch] = await Promise.all([
    listOrders(user, { category, kind }),
    listSupplyDepots(user),
    listArticles(user),
    listCampaigns(user, "JOUETS"),
    listCampaigns(user, "MERCH"),
  ]);
  const today = todayParis();
  const campaigns = [...toys, ...merch].filter((c) => c.status !== "TERMINE");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Commandes & livraisons DPS"
        description="Commandes passées à la centrale et dispatch des fournitures vers les dépôts."
      >
        {canWrite ? (
          <FormDialog
            key={`${categorie}-${nature}`}
            action={createOrderAction}
            trigger={
              <>
                <Plus /> Nouvelle commande
              </>
            }
            title="Nouvelle commande"
            testId="new-order-button"
            submitLabel="Enregistrer la commande"
          >
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Nature"
                name="kind"
                options={SUPPLY_ORDER_KIND_LABELS}
                defaultValue={kind ?? "COMMANDE"}
              />
              <Field label="Fournisseur" name="supplier" required defaultValue="DPS" />
            </div>
            <SelectField
              label="Dépôt destinataire"
              name="depotId"
              options={depots.map((d) => ({ value: d.id, label: d.name }))}
              placeholder="Centrale DPS"
            />
            {campaigns.length > 0 ? (
              <SelectField
                label="Campagne (jouets, concept store)"
                name="campaignId"
                options={campaigns.map((c) => ({ value: c.id, label: c.title }))}
                placeholder="—"
              />
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Commandé le" name="orderDate" type="date" required defaultValue={today} />
              <Field label="Livraison prévue" name="expectedDate" type="date" />
            </div>
            <QuantityInputs
              articles={articles.filter((a) => !category || a.category === category)}
            />
            <TextareaField label="Note" name="notes" rows={2} />
          </FormDialog>
        ) : null}
      </PageHeader>

      <ViewTabs
        active={kind === "DISPATCH" ? "dispatch" : (category ?? "tout")}
        tabs={[
          { key: "tout", label: "Tout", href: "/appro/commandes" },
          {
            key: "EMBALLAGE",
            label: "Emballages",
            href: "/appro/commandes?categorie=EMBALLAGE",
          },
          { key: "SAUCE", label: "Sauces", href: "/appro/commandes?categorie=SAUCE" },
          { key: "dispatch", label: "Dispatch", href: "/appro/commandes?nature=DISPATCH" },
        ]}
      />

      <DataTable
        testId="orders-table"
        head={["Date", "Destination", "Articles", "Livraison", "Statut"]}
        count={orders.length}
        empty="Aucune commande."
      >
        {orders.map((order) => (
          <TableRow key={order.id}>
            <TableCell>
              {formatDateFr(order.orderDate)}
              <div className="text-xs text-muted-foreground">
                {order.kind === "DISPATCH" ? "Dispatch" : order.supplier} ·{" "}
                {SUPPLY_CATEGORY_LABELS[order.category]}
              </div>
            </TableCell>
            <TableCell>{order.depot?.name ?? "Centrale DPS"}</TableCell>
            <TableCell className="text-sm">
              {order.lines.map((l) => (
                <div key={l.id}>
                  {l.ingredient.name} × {formatQuantity(l.quantity)}
                </div>
              ))}
              {order.notes ? (
                <div className="text-xs text-muted-foreground">{order.notes}</div>
              ) : null}
            </TableCell>
            <TableCell>
              {order.deliveredDate
                ? `Livrée le ${formatDateFr(order.deliveredDate)}`
                : order.expectedDate
                  ? `Prévue le ${formatDateFr(order.expectedDate)}`
                  : "—"}
              {isOrderLate(order, today) ? (
                <Badge variant="destructive" className="ml-2">
                  En retard
                </Badge>
              ) : null}
            </TableCell>
            <TableCell>
              {canWrite ? (
                <ActionForm
                  key={order.status}
                  action={setOrderStatusAction}
                  hidden={{ orderId: order.id }}
                  submitLabel="OK"
                  className="flex items-center gap-1.5"
                >
                  <select
                    name="status"
                    defaultValue={order.status}
                    aria-label="Statut de la commande"
                    className={`${selectClassName} w-36`}
                  >
                    {Object.entries(SUPPLY_ORDER_STATUS_LABELS).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </ActionForm>
              ) : (
                SUPPLY_ORDER_STATUS_LABELS[order.status]
              )}
            </TableCell>
          </TableRow>
        ))}
      </DataTable>
    </div>
  );
}
