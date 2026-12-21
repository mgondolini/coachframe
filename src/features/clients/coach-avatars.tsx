"use client";

import { useTranslations } from "next-intl";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { UserAvatar } from "@/components/user-avatar";
import type { ClientCoachView } from "@/server/services/clients.service";

/**
 * Coach di riferimento nell'elenco (A-01): avatar affiancati. Al passaggio del mouse o con
 * il focus, il tooltip dice nome e tema; il lettore di schermo legge lo stesso testo.
 */
export function CoachAvatars({ coaches }: { coaches: ClientCoachView[] }) {
  const t = useTranslations("clients.referenceCoaches");
  const tc = useTranslations("common");
  if (coaches.length === 0) {
    return <span className="text-muted-foreground">{t("none")}</span>;
  }
  return (
    <TooltipProvider>
      <ul className="flex flex-nowrap items-center">
        {coaches.map((coach) => {
          const label = t("avatarLabel", {
            name: coach.coachName || tc("unnamed"),
            topic: coach.topicName,
          });
          return (
            <li key={coach.topicId}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    role="img"
                    tabIndex={0}
                    aria-label={label}
                    className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <UserAvatar
                      name={coach.coachName}
                      imageUrl={coach.avatarUrl}
                      className="size-8 ring-2 ring-card"
                    />
                  </span>
                </TooltipTrigger>
                <TooltipContent>{label}</TooltipContent>
              </Tooltip>
            </li>
          );
        })}
      </ul>
    </TooltipProvider>
  );
}
