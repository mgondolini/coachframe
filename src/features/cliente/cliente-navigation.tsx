import { House, MessageCircle, Newspaper, PlaySquare } from "lucide-react";

import type { NavEntry } from "@/components/layout/nav-types";

/**
 * Voci del menu cliente. Una voce si aggiunge solo quando la sua pagina esiste
 * (vedi CLAUDE.md).
 */
export const CLIENTE_NAV: NavEntry[] = [
  { href: "/app", labelKey: "home", icon: <House />, exact: true },
  { href: "/app/video", labelKey: "videos", icon: <PlaySquare /> },
  { href: "/app/bacheca", labelKey: "board", icon: <Newspaper /> },
  { href: "/app/chat", labelKey: "chat", icon: <MessageCircle /> },
];

export const CLIENTE_CHAT_HREF = "/app/chat";
