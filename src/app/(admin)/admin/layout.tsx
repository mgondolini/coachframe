import { Suspense } from "react";

import { useNavItems } from "@/components/layout/use-nav-items";
import { PageSkeleton } from "@/components/page-skeleton";
import { AdminShell } from "@/features/admin/admin-shell";
import { ADMIN_CHAT_HREF, ADMIN_NAV, ADMIN_ONLY_NAV } from "@/features/admin/admin-navigation";
import { CurrentAccount, CurrentAccountSkeleton } from "@/features/auth/current-account";
import { RoleGate } from "@/features/auth/role-gate";
import { withChatBadge } from "@/features/chat/chat-nav-badge";
import {
  NotificationsMenu,
  NotificationsMenuSkeleton,
} from "@/features/notifications/notifications-menu";
import { STAFF_ROLES } from "@/lib/constants";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  const items = withChatBadge(useNavItems(ADMIN_NAV), ADMIN_CHAT_HREF);
  const adminItems = useNavItems(ADMIN_ONLY_NAV);
  return (
    <AdminShell
      items={items}
      adminItems={adminItems}
      account={
        <Suspense fallback={<CurrentAccountSkeleton />}>
          <CurrentAccount profileHref="/admin/profilo" />
        </Suspense>
      }
      notifications={
        <Suspense fallback={<NotificationsMenuSkeleton />}>
          <NotificationsMenu roles={STAFF_ROLES} />
        </Suspense>
      }
      accountCompact={
        <Suspense fallback={<CurrentAccountSkeleton compact />}>
          <CurrentAccount compact profileHref="/admin/profilo" />
        </Suspense>
      }
    >
      <Suspense fallback={<PageSkeleton />}>
        <RoleGate roles={STAFF_ROLES}>{children}</RoleGate>
      </Suspense>
    </AdminShell>
  );
}
