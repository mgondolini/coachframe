import type { ReactNode } from "react";

import { Brand } from "@/components/layout/brand";
import { MobileNavMenu } from "@/components/layout/mobile-nav-menu";
import type { NavItem } from "@/components/layout/nav-types";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { SkipLink } from "@/components/layout/skip-link";

type AdminShellProps = {
  items: NavItem[];
  children: ReactNode;
};

/**
 * Layout dell'area admin e coach, pensato per desktop: menu laterale fisso da 768 px in su,
 * sotto un menu a tendina nella barra in alto.
 */
export function AdminShell({ items, children }: AdminShellProps) {
  return (
    <div className="flex min-h-dvh flex-1">
      <SkipLink />
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r bg-sidebar px-4 py-5 md:flex">
        <Brand href="/admin" />
        <SidebarNav items={items} label="Menu principale" />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b bg-card px-4 md:hidden">
          <Brand href="/admin" />
          <MobileNavMenu items={items} />
        </header>
        <main
          id="contenuto"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:px-8 lg:px-10"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
