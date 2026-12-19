import { Suspense } from "react";

import { PageSkeleton } from "@/components/page-skeleton";
import { CurrentAccount, CurrentAccountSkeleton } from "@/features/auth/current-account";
import { RoleGate } from "@/features/auth/role-gate";
import { ClienteShell } from "@/features/cliente/cliente-shell";
import { CLIENTE_NAV } from "@/features/cliente/cliente-navigation";

export default function ClienteLayout({ children }: LayoutProps<"/app">) {
  return (
    <ClienteShell
      items={CLIENTE_NAV}
      account={
        <Suspense fallback={<CurrentAccountSkeleton />}>
          <CurrentAccount profileHref="/app/profilo" />
        </Suspense>
      }
      accountCompact={
        <Suspense fallback={<CurrentAccountSkeleton compact />}>
          <CurrentAccount compact profileHref="/app/profilo" />
        </Suspense>
      }
    >
      <Suspense fallback={<PageSkeleton />}>
        <RoleGate roles={["client"]}>{children}</RoleGate>
      </Suspense>
    </ClienteShell>
  );
}
