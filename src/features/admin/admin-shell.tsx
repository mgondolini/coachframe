import { type ReactNode, Suspense } from "react";

import { Brand, BrandSkeleton } from "@/components/layout/brand";
import type { NavItem } from "@/components/layout/nav-types";
import { RoleNav } from "@/components/layout/role-nav";
import { SkipLink } from "@/components/layout/skip-link";
import { ROLE_HOME } from "@/lib/constants";
import { useTranslations } from "next-intl";

type AdminShellProps = {
  items: NavItem[];
  /** Voci solo per l'admin, in fondo al menu. */
  adminItems?: NavItem[];
  /** Menu dell'account in fondo al menu laterale. */
  account?: ReactNode;
  /** Menu dell'account compatto, nella barra in alto su schermi piccoli. */
  accountCompact?: ReactNode;
  /** Campanella delle notifiche: accanto al nome dell'app e nella barra in alto. */
  notifications?: ReactNode;
  children: ReactNode;
};

/**
 * Layout dell'area admin e coach, pensato per desktop: menu laterale fisso da 768 px in su,
 * sotto un menu a tendina nella barra in alto.
 */
export function AdminShell({
  items,
  adminItems,
  account,
  accountCompact,
  notifications,
  children,
}: AdminShellProps) {
  const t = useTranslations("nav");
  return (
    <div className="flex min-h-dvh flex-1">
      <SkipLink />
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r bg-sidebar px-4 py-5 md:flex">
        <div className="flex items-center justify-between gap-2">
          <Suspense fallback={<BrandSkeleton />}>
            <Brand href={ROLE_HOME.admin} />
          </Suspense>
          {notifications}
        </div>
        <RoleNav items={items} adminItems={adminItems} variant="sidebar" label={t("mainMenu")} />
        {account ? <div className="mt-auto border-t pt-4">{account}</div> : null}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b bg-card px-4 md:hidden">
          <Suspense fallback={<BrandSkeleton />}>
            <Brand href={ROLE_HOME.admin} />
          </Suspense>
          <div className="flex items-center gap-2">
            {notifications}
            <RoleNav items={items} adminItems={adminItems} variant="mobile" label={t("mainMenu")} />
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
