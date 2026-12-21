import { Suspense } from "react";

import { useNavItems } from "@/components/layout/use-nav-items";

import { PageSkeleton } from "@/components/page-skeleton";
import { CurrentAccount, CurrentAccountSkeleton } from "@/features/auth/current-account";
import { RoleGate } from "@/features/auth/role-gate";
import { withChatBadge } from "@/features/chat/chat-nav-badge";
import {
  NotificationsMenu,
  NotificationsMenuSkeleton,
} from "@/features/notifications/notifications-menu";
import { ClienteShell } from "@/features/cliente/cliente-shell";
import { CLIENTE_CHAT_HREF, CLIENTE_NAV } from "@/features/cliente/cliente-navigation";

export default function ClienteLayout({ children }: LayoutProps<"/app">) {
  const items = withChatBadge(useNavItems(CLIENTE_NAV), CLIENTE_CHAT_HREF);
  return (
    <ClienteShell
      items={items}
      account={
        <Suspense fallback={<CurrentAccountSkeleton />}>
          <CurrentAccount profileHref="/app/profilo" />
        </Suspense>
      }
      notifications={
        <Suspense fallback={<NotificationsMenuSkeleton />}>
          <NotificationsMenu roles={["client"]} />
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
