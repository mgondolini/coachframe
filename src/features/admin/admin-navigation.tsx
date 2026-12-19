import { House, Users } from "lucide-react";

import type { NavEntry } from "@/components/layout/nav-types";

/**
 * Voci del menu admin e coach. Una voce si aggiunge solo quando la sua pagina esiste
 * (vedi CLAUDE.md).
 */
export const ADMIN_NAV: NavEntry[] = [
  { href: "/admin", labelKey: "home", icon: <House />, exact: true },
  { href: "/admin/clienti", labelKey: "clients", icon: <Users /> },
];
