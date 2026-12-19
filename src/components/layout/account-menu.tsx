"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/server/actions/auth.actions";

type AccountMenuProps = {
  fullName: string;
  email: string;
  roleLabel: string;
  /** compact: solo l'avatar, per la barra in alto su schermi piccoli. */
  compact?: boolean;
};

function initials(fullName: string, email: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return email.slice(0, 1).toUpperCase();
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/** Avatar dell'utente con il menu dell'account: chi sei ed "Esci". */
export function AccountMenu({ fullName, email, roleLabel, compact = false }: AccountMenuProps) {
  const [pending, startTransition] = useTransition();
  const displayName = fullName.trim() || email;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account di ${displayName}`}
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-lg text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
          compact ? "min-w-11 justify-center" : "w-full px-2 py-2",
        )}
      >
        <Avatar>
          <AvatarFallback className="bg-secondary font-semibold text-brand">
            {initials(fullName, email)}
          </AvatarFallback>
        </Avatar>
        {compact ? null : (
          <span className="flex min-w-0 flex-col">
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
        <DropdownMenuItem
          disabled={pending}
          className="min-h-11"
          onSelect={() => startTransition(() => logoutAction())}
        >
          <LogOut aria-hidden />
          {pending ? "Uscita in corso…" : "Esci"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
