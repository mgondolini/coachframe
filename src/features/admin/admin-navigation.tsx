import { House, Users } from "lucide-react";

import type { NavItem } from "@/components/layout/nav-types";

/**
 * Voci del menu admin e coach. Una voce si aggiunge solo quando la sua pagina esiste
 * (vedi CLAUDE.md).
 */
export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Home", icon: <House />, exact: true },
  { href: "/admin/clienti", label: "Clienti", icon: <Users /> },
];
