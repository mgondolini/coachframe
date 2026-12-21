"use client";

import { LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/user-avatar";
import { cn } from "@/lib/utils";
import { forgetPushDevice } from "@/lib/push-device";
import { logoutAction } from "@/server/actions/auth.actions";
import { useTranslations } from "next-intl";

type AccountMenuProps = {
  fullName: string;
  email: string;
  roleLabel: string;
  avatarUrl?: string | null;
  /** Pagina del profilo, se l'area ne ha una. */
  profileHref?: string;
  /** compact: solo l'avatar, per la barra in alto su schermi piccoli. */
  compact?: boolean;
};

/** Avatar dell'utente con il menu dell'account: chi sei, profilo ed "Esci". */
export function AccountMenu({
  fullName,
  email,
  roleLabel,
  avatarUrl,
  profileHref,
  compact = false,
}: AccountMenuProps) {
  const t = useTranslations("nav.account");
  const [pending, startTransition] = useTransition();
  const displayName = fullName.trim() || email;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        // Solo avatar: serve un nome. Altrimenti il nome è il testo visibile, con "Account di"
        // davanti per chi usa un lettore di schermo (WCAG 2.5.3).
        aria-label={compact ? t("label", { name: displayName }) : undefined}
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-lg text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
          compact ? "min-w-11 justify-center" : "w-full px-2 py-2",
        )}
      >
        <span aria-hidden className="contents">
          <UserAvatar name={fullName} imageUrl={avatarUrl} fallback={email} />
        </span>
        {compact ? null : (
          <span className="flex min-w-0 flex-col">
            <span className="sr-only">{t("prefix")}</span>
            <span className="truncate font-medium text-foreground">{displayName}</span>
            <span className="truncate text-sm text-muted-foreground">{roleLabel}</span>
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={compact ? "end" : "start"} className="min-w-56">
        <DropdownMenuLabel className="flex flex-col">
          <span className="font-medium text-foreground">{displayName}</span>
          <span className="text-sm font-normal text-muted-foreground">{email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {profileHref ? (
          <DropdownMenuItem asChild className="min-h-11">
            <Link href={profileHref}>
              <UserRound aria-hidden />
              {t("profile")}
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem
          disabled={pending}
          className="min-h-11"
          onSelect={() =>
            startTransition(async () => {
              await forgetPushDevice();
              await logoutAction();
            })
          }
        >
          <LogOut aria-hidden />
          {pending ? t("loggingOut") : t("logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
