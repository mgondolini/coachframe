import { BookOpen, Home, MessageCircle, Settings, Users } from "lucide-react";

import type { NavItem } from "@/components/layout/nav-types";

/** Voci finte, solo per vedere i layout in /dev/ui. Non sono le voci reali dell'app. */
export const DEMO_ADMIN_NAV: NavItem[] = [
  { href: "/dev/ui/admin", label: "Panoramica", icon: <Home aria-hidden /> },
  { href: "/dev/ui/admin/clienti", label: "Clienti", icon: <Users aria-hidden /> },
  { href: "/dev/ui/admin/moduli", label: "Moduli", icon: <BookOpen aria-hidden /> },
  { href: "/dev/ui/admin/chat", label: "Chat", icon: <MessageCircle aria-hidden /> },
  { href: "/dev/ui/admin/impostazioni", label: "Impostazioni", icon: <Settings aria-hidden /> },
];

export const DEMO_CLIENTE_NAV: NavItem[] = [
  { href: "/dev/ui/cliente", label: "Home", icon: <Home aria-hidden /> },
  { href: "/dev/ui/cliente/percorso", label: "Percorso", icon: <BookOpen aria-hidden /> },
  { href: "/dev/ui/cliente/chat", label: "Chat", icon: <MessageCircle aria-hidden /> },
  { href: "/dev/ui/cliente/profilo", label: "Profilo", icon: <Settings aria-hidden /> },
];
