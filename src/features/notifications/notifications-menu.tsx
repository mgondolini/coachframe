import { Bell } from "lucide-react";

import type { Role } from "@/lib/constants";
import { requireUser } from "@/server/services/auth.service";
import { getNotifications } from "@/server/services/notifications.service";

import { NotificationBell } from "./notification-bell";

/** Campanella con le notifiche di chi è entrato. */
export async function NotificationsMenu({ roles }: { roles: readonly Role[] }) {
  const user = await requireUser(roles);
  const initial = await getNotifications(user);
  return <NotificationBell userId={user.id} initial={initial} />;
}

/** Segnaposto mentre si caricano le notifiche. */
export function NotificationsMenuSkeleton() {
  return (
    <span
      aria-hidden
      className="flex size-11 shrink-0 items-center justify-center rounded-[14px] border bg-card text-muted-foreground"
    >
      <Bell className="size-5" />
    </span>
  );
}
