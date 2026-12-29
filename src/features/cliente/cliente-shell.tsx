import { type ReactNode, Suspense } from "react";

import { Brand, BrandSkeleton } from "@/components/layout/brand";
import { NavLink } from "@/components/layout/nav-link";
import type { NavItem } from "@/components/layout/nav-types";
import { PageContainer } from "@/components/layout/page-container";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { SkipLink } from "@/components/layout/skip-link";
import { ROLE_HOME } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

type ClienteShellProps = {
  items: NavItem[];
  /** Menu dell'account in fondo al menu laterale. */
  account?: ReactNode;
  /** Menu dell'account compatto, nella barra in alto su schermi piccoli. */
  accountCompact?: ReactNode;
  /** Campanella delle notifiche: accanto al nome dell'app e nella barra in alto. */
  notifications?: ReactNode;
  children: ReactNode;
};

/**
 * Layout dell'area cliente: menu laterale da 1024 px in su, sotto una barra fissa in basso
 * con icone ed etichette.
 */
export function ClienteShell({
  items,
  account,
  accountCompact,
  notifications,
  children,
}: ClienteShellProps) {
  const t = useTranslations("nav");
  const hasNav = items.length > 0;

  return (
    // group/shell: dentro una conversazione (data-chat-open) sotto i 768 px intestazione e barra
    // in basso spariscono, la conversazione occupa tutto lo schermo.
    <div className="group/shell flex min-h-dvh flex-1">
      <SkipLink />
      <aside className="sidebar-dark sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 bg-sidebar px-4 py-5 lg:flex">
        <div className="flex items-center justify-between gap-2">
          <Suspense fallback={<BrandSkeleton />}>
            <Brand href={ROLE_HOME.client} />
          </Suspense>
          {notifications}
        </div>
        <SidebarNav items={items} label={t("mainMenu")} />
        {account ? <div className="mt-auto border-t pt-4">{account}</div> : null}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b bg-card px-4 group-has-data-chat-open/shell:max-md:hidden lg:hidden">
          <Suspense fallback={<BrandSkeleton />}>
            <Brand href={ROLE_HOME.client} />
          </Suspense>
          <div className="flex items-center gap-2">
            {notifications}
            {accountCompact}
          </div>
        </header>
        {/* Sotto lg restano gli spazi dell'area cliente, con la barra in basso. */}
        <PageContainer
          className={cn(
            "max-lg:py-6 group-has-data-chat-open/shell:max-md:p-0",
            hasNav && "max-lg:pb-28",
          )}
        >
          {children}
        </PageContainer>
      </div>

      {hasNav ? (
        <nav
          aria-label={t("mainMenu")}
          className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] shadow-lg group-has-data-chat-open/shell:max-md:hidden lg:hidden"
        >
          {/* Colonne uguali: la pillola della voce attiva ha la stessa misura su ogni pagina. */}
          <ul className="mx-auto grid max-w-lg auto-cols-fr grid-flow-col gap-1 px-2 py-1.5">
            {items.map((item) => (
              <li key={item.href} className="flex min-w-0">
                <NavLink item={item} variant="bottom" />
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
