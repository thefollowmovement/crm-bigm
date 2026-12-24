import { ViewTabs } from "@/components/view-tabs";

export function MercurialeTabs({ active }: { active: "mercuriale" | "versions" }) {
  return (
    <ViewTabs
      active={active}
      tabs={[
        { key: "mercuriale", label: "Mercuriale", href: "/achats/mercuriale" },
        { key: "versions", label: "Versions", href: "/achats/mercuriale/versions" },
        { key: "achats", label: "Achats DPS", href: "/achats" },
      ]}
    />
  );
}
