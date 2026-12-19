import { Suspense } from "react";

import { getCurrentUser } from "@/server/services/auth.service";

import { MobileNavMenu } from "./mobile-nav-menu";
import type { NavItem } from "./nav-types";
import { SidebarNav } from "./sidebar-nav";

type RoleNavProps = {
  items: NavItem[];
  /** Voci in più solo per l'admin (es. Team, Impostazioni studio). */
  adminItems?: NavItem[];
  variant: "sidebar" | "mobile";
  label: string;
};

function NavView({ items, variant, label }: Omit<RoleNavProps, "adminItems">) {
  return variant === "sidebar" ? (
    <SidebarNav items={items} label={label} />
  ) : (
    <MobileNavMenu items={items} />
  );
}

async function AdminAwareNav({ items, adminItems = [], variant, label }: RoleNavProps) {
  const user = await getCurrentUser();
  const all = user?.role === "admin" ? [...items, ...adminItems] : items;
  return <NavView items={all} variant={variant} label={label} />;
}

/**
 * Menu con le voci riservate all'admin. Il ruolo si legge dalla sessione: finché non c'è,
 * il menu mostra le voci di tutti.
 */
export function RoleNav(props: RoleNavProps) {
  if (!props.adminItems?.length) return <NavView {...props} />;
  return (
    <Suspense fallback={<NavView {...props} />}>
      <AdminAwareNav {...props} />
    </Suspense>
  );
}
