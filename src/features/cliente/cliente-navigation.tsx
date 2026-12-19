import { House, PlaySquare } from "lucide-react";

import type { NavEntry } from "@/components/layout/nav-types";

/**
 * Voci del menu cliente. Una voce si aggiunge solo quando la sua pagina esiste
 * (vedi CLAUDE.md): Bacheca e Chat arrivano con le loro fasi.
 */
export const CLIENTE_NAV: NavEntry[] = [
  { href: "/app", labelKey: "home", icon: <House />, exact: true },
  { href: "/app/video", labelKey: "videos", icon: <PlaySquare /> },
];
