import { Newspaper, PlaySquare, Settings, Tag, UserCog, Users } from "lucide-react";

import type { NavEntry } from "@/components/layout/nav-types";

/**
 * Voci del menu admin e coach. Una voce si aggiunge solo quando la sua pagina esiste
 * (vedi CLAUDE.md).
 */
export const ADMIN_NAV: NavEntry[] = [
  { href: "/admin/clienti", labelKey: "clients", icon: <Users /> },
  { href: "/admin/video", labelKey: "videos", icon: <PlaySquare /> },
  { href: "/admin/temi", labelKey: "topics", icon: <Tag /> },
  { href: "/admin/bacheca", labelKey: "board", icon: <Newspaper /> },
];

/** Voci solo per l'admin (A-13, A-15). */
export const ADMIN_ONLY_NAV: NavEntry[] = [
  { href: "/admin/team", labelKey: "team", icon: <UserCog /> },
  { href: "/admin/impostazioni", labelKey: "settings", icon: <Settings /> },
];
