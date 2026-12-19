"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { isActivePath } from "./nav-link";
import type { NavItem } from "./nav-types";
import { useTranslations } from "next-intl";

/** Menu a tendina per gli schermi stretti, quando la barra laterale è nascosta. */
export function MobileNavMenu({ items }: { items: NavItem[] }) {
  const t = useTranslations("nav");
  if (items.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("openMenu")}>
          <Menu aria-hidden className="size-6" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <MobileNavItems items={items} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Le voci si montano solo a menu aperto: lì il percorso corrente è sempre disponibile. */
function MobileNavItems({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return items.map((item) => {
    const active = item.exact ? pathname === item.href : isActivePath(pathname, item.href);
    return (
      <DropdownMenuItem key={item.href} asChild>
        <Link
          href={item.href}
          aria-current={active ? "page" : undefined}
          className="aria-[current=page]:font-semibold aria-[current=page]:text-brand [&_svg]:size-5"
        >
          {item.icon}
          {item.label}
        </Link>
      </DropdownMenuItem>
    );
  });
}
