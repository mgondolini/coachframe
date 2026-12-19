"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

import type { NavItem } from "./nav-types";

/** Vero se il percorso corrente è la voce stessa o una sua sotto-pagina. */
export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

type NavLinkProps = {
  item: NavItem;
  /** sidebar: voce in colonna; bottom: icona sopra l'etichetta, per la barra in basso. */
  variant?: "sidebar" | "bottom";
};

export function NavLink({ item, variant = "sidebar" }: NavLinkProps) {
  const pathname = usePathname();
  const active = item.exact ? pathname === item.href : isActivePath(pathname, item.href);

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center rounded-lg font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-5 [&_svg]:shrink-0",
        variant === "sidebar" && "min-h-11 gap-3 px-3 text-base",
        variant === "bottom" && "min-h-14 flex-1 flex-col justify-center gap-1 px-1 text-xs",
        active
          ? "bg-brand text-brand-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
      )}
    >
      {item.icon}
      <span className={cn(variant === "bottom" && "truncate")}>{item.label}</span>
    </Link>
  );
}
