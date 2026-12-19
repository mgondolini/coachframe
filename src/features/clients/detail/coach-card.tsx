"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/user-avatar";
import { type Role } from "@/lib/constants";
import { changeClientCoachAction } from "@/server/actions/clients.actions";
import type { StaffOption } from "@/server/services/clients.service";

import { DetailCard } from "./detail-card";
import { useServerAction } from "@/components/use-server-action";
import { useFormatter, useTranslations } from "next-intl";

const SELECT_CLASSES =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

type CoachCardProps = {
  clientId: string;
  coach: { id: string; name: string; role: Role; avatarUrl: string | null; since: string } | null;
  /** Solo l'admin cambia la coach di riferimento (ST-05). */
  canChange: boolean;
  options: StaffOption[];
};

/** "Coach di riferimento" con "Cambia coach" per l'admin (A-05). */
export function CoachCard({ clientId, coach, canChange, options }: CoachCardProps) {
  const t = useTranslations("clients.coach");
  const tc = useTranslations("common");
  const format = useFormatter();
  const [selected, setSelected] = useState(coach?.id ?? "");
  const { pending, run } = useServerAction();

  return (
    <DetailCard title={t("title")}>
      {coach ? (
        <div className="flex items-center gap-3">
          <UserAvatar name={coach.name} imageUrl={coach.avatarUrl} className="size-11" />
          <span className="flex flex-col">
            <span className="font-medium text-foreground">{coach.name || tc("unnamed")}</span>
            <span className="text-sm text-muted-foreground">
              {t("since", {
                role: t(`roleDescription.${coach.role}`),
                date: format.dateTime(new Date(coach.since), "day"),
              })}
            </span>
          </span>
        </div>
      ) : null}
      {canChange ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const name = options.find((option) => option.id === selected)?.name || tc("unnamed");
            run(
              () => changeClientCoachAction({ clientId, coachId: selected }),
              t("changed", { name }),
            );
          }}
        >
          <Label htmlFor="cambia-coach">{t("change")}</Label>
          <div className="flex gap-2">
            <select
              id="cambia-coach"
              className={SELECT_CLASSES}
              value={selected}
              onChange={(event) => setSelected(event.target.value)}
            >
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name || tc("unnamed")}
                </option>
              ))}
            </select>
            <Button type="submit" disabled={pending || !selected || selected === coach?.id}>
              {pending ? tc("actions.saving") : tc("actions.save")}
            </Button>
          </div>
        </form>
      ) : null}
      <p className="text-sm text-muted-foreground">
        {canChange ? t("sharedAdmin") : t("sharedCoach")}
      </p>
    </DetailCard>
  );
}
