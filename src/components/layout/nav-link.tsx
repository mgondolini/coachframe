"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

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

/**
 * Voce di menu evidenziata quando è la pagina corrente. Il percorso è un dato della richiesta
 * nelle pagine dinamiche (es. /admin/clienti/[id]): finché non c'è, la voce è senza evidenza.
 */
export function NavLink(props: NavLinkProps) {
  return (
    <Suspense fallback={<NavLinkView {...props} active={false} />}>
      <ActiveNavLink {...props} />
    </Suspense>
  );
}

function ActiveNavLink(props: NavLinkProps) {
  const pathname = usePathname();
  const active = props.item.exact
    ? pathname === props.item.href
    : isActivePath(pathname, props.item.href);
  return <NavLinkView {...props} active={active} />;
}

function NavLinkView({ item, variant = "sidebar", active }: NavLinkProps & { active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center rounded-lg font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-5 [&_svg]:shrink-0",
        variant === "sidebar" && "min-h-11 gap-3 px-3 text-base",
        variant === "bottom" && "h-14 w-full min-w-0 flex-col justify-center gap-1 px-1 text-xs",
        variant === "sidebar" &&
          (active
            ? "bg-brand text-brand-foreground"
            : "text-foreground hover:bg-accent hover:text-accent-foreground"),
        variant === "bottom" &&
          (active
            ? "bg-secondary text-secondary-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"),
      )}
    >
      <span className="relative flex">
        {item.icon}
        {item.badge && variant === "bottom" ? (
          <span className="absolute -top-2 left-3">{item.badge}</span>
        ) : null}
      </span>
      <span className={cn(variant === "bottom" && "truncate")}>{item.label}</span>
      {item.badge && variant === "sidebar" ? <span className="ml-auto">{item.badge}</span> : null}
    </Link>
  );
}
