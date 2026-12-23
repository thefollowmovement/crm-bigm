import type { Metadata } from "next";

import { AccessDenied } from "@/components/access-denied";
import { FormDialog } from "@/components/form-dialog";
import { Field, SelectField } from "@/components/form-fields";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/view-tabs";
import { requireUser } from "@/lib/auth/current-user";
import { can } from "@/lib/authz/permissions";
import { DELIVERY_CHANNELS, type PlatformStatus } from "@/lib/delivery";
import { PLATFORM_LABELS, PLATFORM_STATUS_LABELS } from "@/lib/labels";
import { getRestaurantMatrix } from "@/services/delivery.service";

import { setRestaurantStatusAction } from "../actions";
import { DataTable } from "../../appro/ui";

export const metadata: Metadata = { title: "Restaurants sur les plateformes" };

const VARIANTS: Record<PlatformStatus, BadgeProps["variant"]> = {
  ACTIF: "success",
  EN_ATTENTE: "warning",
  SUSPENDU: "destructive",
};

export default async function RestaurantsPage() {
  const user = await requireUser();
  if (!can(user, "delivery:read")) return <AccessDenied />;

  const stores = await getRestaurantMatrix(user);
  const canWrite = can(user, "delivery:write");
  const activeCount = (channel: (typeof DELIVERY_CHANNELS)[number]) =>
    stores.filter((s) => s.channels[channel]?.status === "ACTIF").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Restaurants sur les plateformes"
        description={DELIVERY_CHANNELS.map(
          (c) => `${PLATFORM_LABELS[c]} : ${activeCount(c)}/${stores.length} actifs`
        ).join(" · ")}
      />
      <DataTable
        testId="restaurants-table"
        head={["Restaurant", ...DELIVERY_CHANNELS.map((c) => PLATFORM_LABELS[c])]}
        count={stores.length}
        empty="Aucun restaurant."
      >
        {stores.map((store) => (
          <TableRow key={store.id}>
            <TableCell className="font-medium">
              {store.name}
              <div className="text-xs font-normal text-muted-foreground">
                {store.code}
              </div>
            </TableCell>
            {DELIVERY_CHANNELS.map((channel) => {
              const account = store.channels[channel];
              const badge = (
                <Badge variant={account ? VARIANTS[account.status] : "outline"}>
                  {account ? PLATFORM_STATUS_LABELS[account.status] : "Non inscrit"}
                </Badge>
              );
              return (
                <TableCell key={channel}>
                  {canWrite ? (
                    <FormDialog
                      action={setRestaurantStatusAction}
                      trigger={badge}
                      title={`${store.name} — ${PLATFORM_LABELS[channel]}`}
                      hidden={{ storeId: store.id, platform: channel }}
                      variant="ghost"
                      size="sm"
                      testId={`status-${store.code}-${channel}`}
                    >
                      <SelectField
                        label="Statut"
                        name="status"
                        options={PLATFORM_STATUS_LABELS}
                        defaultValue={account?.status ?? "EN_ATTENTE"}
                      />
                      <Field
                        label="Identifiant sur la plateforme"
                        name="accountRef"
                        defaultValue={account?.accountRef ?? ""}
                      />
                    </FormDialog>
                  ) : (
                    badge
                  )}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
      </DataTable>
    </div>
  );
}
