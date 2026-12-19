"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/user-avatar";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { formatDay } from "@/lib/dates";
import { changeClientCoachAction } from "@/server/actions/clients.actions";
import type { StaffOption } from "@/server/services/clients.service";

import { DetailCard } from "./detail-card";
import { useClientAction } from "./use-client-action";

const SELECT_CLASSES =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin: "Admin e coach",
  coach: "Coach",
  client: ROLE_LABELS.client,
};

type CoachCardProps = {
  clientId: string;
  coach: { id: string; name: string; role: Role; avatarUrl: string | null; since: string } | null;
  /** Solo l'admin cambia la coach di riferimento (ST-05). */
  canChange: boolean;
  options: StaffOption[];
};

/** "Coach di riferimento" con "Cambia coach" per l'admin (A-05). */
export function CoachCard({ clientId, coach, canChange, options }: CoachCardProps) {
  const [selected, setSelected] = useState(coach?.id ?? "");
  const { pending, run } = useClientAction();

  return (
    <DetailCard title="Coach di riferimento">
      {coach ? (
        <div className="flex items-center gap-3">
          <UserAvatar name={coach.name} imageUrl={coach.avatarUrl} className="size-11" />
          <span className="flex flex-col">
            <span className="font-medium text-foreground">{coach.name}</span>
            <span className="text-sm text-muted-foreground">
              {ROLE_DESCRIPTIONS[coach.role]} · dal {formatDay(coach.since)}
            </span>
          </span>
        </div>
      ) : null}
      {canChange ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const name = options.find((option) => option.id === selected)?.name ?? "";
            run(
              () => changeClientCoachAction({ clientId, coachId: selected }),
              `Ora la coach di riferimento è ${name}.`,
            );
          }}
        >
          <Label htmlFor="cambia-coach">Cambia coach</Label>
          <div className="flex gap-2">
            <select
              id="cambia-coach"
              className={SELECT_CLASSES}
              value={selected}
              onChange={(event) => setSelected(event.target.value)}
            >
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
            <Button type="submit" disabled={pending || !selected || selected === coach?.id}>
              {pending ? "Salvataggio…" : "Salva"}
            </Button>
          </div>
        </form>
      ) : null}
      <p className="text-sm text-muted-foreground">
        Il cliente è condiviso: tutte le coach lo vedono.{" "}
        {canChange
          ? "La coach di riferimento la cambi solo tu, come admin."
          : "La coach di riferimento la cambia solo l'admin."}
      </p>
    </DetailCard>
  );
}
