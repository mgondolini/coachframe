import { Suspense } from "react";

import { PageSkeleton } from "@/components/page-skeleton";
import { AdminShell } from "@/features/admin/admin-shell";
import { ADMIN_NAV } from "@/features/admin/admin-navigation";
import { CurrentAccount, CurrentAccountSkeleton } from "@/features/auth/current-account";
import { RoleGate } from "@/features/auth/role-gate";
import { STAFF_ROLES } from "@/lib/constants";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AdminShell
      items={ADMIN_NAV}
      account={
        <Suspense fallback={<CurrentAccountSkeleton />}>
          <CurrentAccount />
        </Suspense>
      }
      accountCompact={
        <Suspense fallback={<CurrentAccountSkeleton compact />}>
          <CurrentAccount compact />
        </Suspense>
      }
    >
      <Suspense fallback={<PageSkeleton />}>
        <RoleGate roles={STAFF_ROLES}>{children}</RoleGate>
      </Suspense>
    </AdminShell>
  );
}
