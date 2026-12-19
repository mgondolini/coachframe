import type { ReactNode } from "react";

import { Brand } from "@/components/layout/brand";
import { MobileNavMenu } from "@/components/layout/mobile-nav-menu";
import type { NavItem } from "@/components/layout/nav-types";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { SkipLink } from "@/components/layout/skip-link";
import { useTranslations } from "next-intl";

type AdminShellProps = {
  items: NavItem[];
  /** Menu dell'account in fondo al menu laterale. */
  account?: ReactNode;
  /** Menu dell'account compatto, nella barra in alto su schermi piccoli. */
  accountCompact?: ReactNode;
  children: ReactNode;
};

/**
 * Layout dell'area admin e coach, pensato per desktop: menu laterale fisso da 768 px in su,
 * sotto un menu a tendina nella barra in alto.
 */
export function AdminShell({ items, account, accountCompact, children }: AdminShellProps) {
  const t = useTranslations("nav");
  return (
    <div className="flex min-h-dvh flex-1">
      <SkipLink />
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r bg-sidebar px-4 py-5 md:flex">
        <Brand href="/admin" />
        <SidebarNav items={items} label={t("mainMenu")} />
        {account ? <div className="mt-auto border-t pt-4">{account}</div> : null}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b bg-card px-4 md:hidden">
          <Brand href="/admin" />
          <div className="flex items-center gap-2">
            <MobileNavMenu items={items} />
            {accountCompact}
          </div>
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
