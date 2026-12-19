import { AccountMenu } from "@/components/layout/account-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { ROLE_LABELS } from "@/lib/constants";
import { getCurrentUser } from "@/server/services/auth.service";
import { getAvatarUrl } from "@/server/services/profile.service";

type CurrentAccountProps = {
  compact?: boolean;
  /** Pagina del profilo dell'area, se esiste. */
  profileHref?: string;
};

/** Menu dell'account dell'utente loggato. Va dentro un <Suspense>: legge la sessione. */
export async function CurrentAccount({ compact = false, profileHref }: CurrentAccountProps) {
  const user = await getCurrentUser();
  if (!user) return null;
  const avatarUrl = await getAvatarUrl(user);
  return (
    <AccountMenu
      fullName={`${user.firstName} ${user.lastName}`}
      email={user.email}
      roleLabel={ROLE_LABELS[user.role]}
      avatarUrl={avatarUrl}
      profileHref={profileHref}
      compact={compact}
    />
  );
}

export function CurrentAccountSkeleton({ compact = false }: { compact?: boolean }) {
  return compact ? (
    <Skeleton className="size-11 rounded-full" />
  ) : (
    <Skeleton className="h-14 w-full rounded-lg" />
  );
}
