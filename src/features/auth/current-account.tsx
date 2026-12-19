import { AccountMenu } from "@/components/layout/account-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/server/services/auth.service";
import { getAvatarUrl } from "@/server/services/profile.service";
import { getTranslations } from "next-intl/server";

type CurrentAccountProps = {
  compact?: boolean;
  /** Pagina del profilo dell'area, se esiste. */
  profileHref?: string;
};

/** Menu dell'account dell'utente loggato. Va dentro un <Suspense>: legge la sessione. */
export async function CurrentAccount({ compact = false, profileHref }: CurrentAccountProps) {
  const user = await getCurrentUser();
  if (!user) return null;
  const [avatarUrl, tRoles] = await Promise.all([
    getAvatarUrl(user),
    getTranslations("team.roles"),
  ]);
  return (
    <AccountMenu
      fullName={`${user.firstName} ${user.lastName}`}
      email={user.email}
      roleLabel={tRoles(user.role)}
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
