"use client";

import { Lock, LockOpen } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useErrorText } from "@/i18n/use-error-text";
import { type ClientModulesOverview, percent, type Progress } from "@/lib/client-progress";
import { relativeDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { setModuleAccessAction, unlockAllModulesAction } from "@/server/actions/modules.actions";

import { DetailCard } from "../detail/detail-card";

type ClientModulesProps = { clientId: string; overview: ClientModulesOverview };

/** Tab "Moduli e avanzamento" (A-06, A-07). */
export function ClientModules({ clientId, overview }: ClientModulesProps) {
  const t = useTranslations("clients.modules");
  const format = useFormatter();
  const errorText = useErrorText();
  const [pending, startTransition] = useTransition();

  // Interruttori aggiornati subito; se il salvataggio non riesce tornano com'erano.
  const [open, setOpen] = useOptimistic(
    new Map(overview.modules.map((module) => [module.id, module.open])),
    (current, change: { ids: string[]; open: boolean }) => {
      const next = new Map(current);
      for (const id of change.ids) next.set(id, change.open);
      return next;
    },
  );
  const isOpen = (id: string) => open.get(id) ?? false;

  const modules = overview.modules;
  const openCount = modules.filter((module) => isOpen(module.id)).length;
  const seen = modules
    .filter((module) => isOpen(module.id))
    .reduce(
      (sum, module) => ({
        seen: sum.seen + module.progress.seen,
        total: sum.total + module.progress.total,
      }),
      { seen: 0, total: 0 },
    );
  const locked = modules.filter((module) => !module.alwaysIncluded && !isOpen(module.id));

  function toggle(moduleId: string, title: string, unlocked: boolean) {
    startTransition(async () => {
      setOpen({ ids: [moduleId], open: unlocked });
      const result = await setModuleAccessAction({ clientId, moduleId, unlocked });
      if (result.ok) toast.success(t(unlocked ? "unlocked" : "locked", { module: title }));
      else toast.error(errorText(result.error) ?? "");
    });
  }

  function unlockAll() {
    startTransition(async () => {
      setOpen({ ids: locked.map((module) => module.id), open: true });
      const result = await unlockAllModulesAction(clientId);
      if (result.ok) toast.success(t("unlockedAll", { count: result.data.changed }));
      else toast.error(errorText(result.error) ?? "");
    });
  }

  function lastVideoWhen(at: string): string {
    const date = new Date(at);
    return t(`lastVideo.${relativeDay(date, new Date())}`, {
      date: format.dateTime(date, "day"),
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid gap-4 sm:grid-cols-3">
        <StatTile
          value={t("count", { seen: openCount, total: modules.length })}
          label={t("stats.openModules")}
        />
        <StatTile
          value={t("count", { seen: seen.seen, total: seen.total })}
          label={t("stats.seenVideos")}
        />
        <StatTile
          value={overview.lastVideo ? lastVideoWhen(overview.lastVideo.at) : "—"}
          label={
            overview.lastVideo
              ? t("stats.lastVideo", { title: overview.lastVideo.title })
              : t("stats.noVideo")
          }
        />
      </dl>

      <DetailCard
        title={t("title")}
        aside={
          <Button
            type="button"
            onClick={unlockAll}
            disabled={pending || locked.length === 0}
            className="min-h-11"
          >
            <LockOpen aria-hidden data-icon="inline-start" />
            {t("unlockAll")}
          </Button>
        }
      >
        <p className="-mt-2 text-base text-muted-foreground">{t("description")}</p>
        <ul className="flex flex-col gap-3">
          {modules.map((module) => {
            const on = isOpen(module.id);
            return (
              <li
                key={module.id}
                className={cn(
                  "flex flex-col gap-4 rounded-2xl border p-4",
                  on ? "bg-card" : "bg-muted/50",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <h3 className="text-base font-semibold text-foreground">{module.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      {module.alwaysIncluded
                        ? t("summary.always", { count: module.progress.total })
                        : on
                          ? module.unlockedAt
                            ? t("summary.unlockedOn", {
                                date: format.dateTime(new Date(module.unlockedAt), "day"),
                                count: module.progress.total,
                              })
                            : t("summary.unlockedNow", { count: module.progress.total })
                          : t("summary.locked", { count: module.progress.total })}
                    </p>
                  </div>
                  {module.alwaysIncluded ? (
                    <Badge variant="aqua">{t("alwaysIncluded")}</Badge>
                  ) : (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={t("switchLabel", { module: module.title })}
                      // aria-disabled e non disabled: il focus resta sull'interruttore.
                      aria-disabled={pending}
                      onClick={() => {
                        if (!pending) toggle(module.id, module.title, !on);
                      }}
                      className="inline-flex min-h-11 items-center gap-3 rounded-full px-2 font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-disabled:cursor-wait"
                    >
                      <span aria-hidden className="inline-flex items-center gap-1.5 text-sm">
                        {on ? <LockOpen className="size-4" /> : <Lock className="size-4" />}
                        {on ? t("unlockedLabel") : t("lockedLabel")}
                      </span>
                      <span
                        aria-hidden
                        className={cn(
                          "flex h-7 w-12 items-center rounded-full p-1 transition-colors",
                          on ? "justify-end bg-primary" : "justify-start bg-muted-foreground",
                        )}
                      >
                        <span className="size-5 rounded-full bg-white shadow-sm" />
                      </span>
                    </button>
                  )}
                </div>

                {on ? (
                  <div className="flex flex-col gap-3">
                    <ProgressBar
                      label={t("progress.module", { module: module.title })}
                      text={t("progress.seen", module.progress)}
                      progress={module.progress}
                    />
                    {module.children.length > 0 ? (
                      <ul className="flex flex-col gap-2 border-l-2 pl-4">
                        {module.children.map((child) => (
                          <li key={child.id} className="flex flex-col gap-1">
                            <span className="text-sm text-foreground">{child.title}</span>
                            <ProgressBar
                              label={t("progress.module", { module: child.title })}
                              text={t("count", child.progress)}
                              progress={child.progress}
                            />
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
        <p className="text-sm text-muted-foreground">{t("lockNote")}</p>
      </DetailCard>
    </div>
  );
}

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col-reverse gap-1 rounded-2xl border bg-card p-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold text-foreground">{value}</dd>
    </div>
  );
}

function ProgressBar({
  label,
  text,
  progress,
}: {
  label: string;
  text: string;
  progress: Progress;
}) {
  const value = percent(progress) ?? 0;
  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={text}
        className="h-2 flex-1 overflow-hidden rounded-full bg-secondary"
      >
        <div className="h-full rounded-full bg-brand" style={{ width: `${value}%` }} />
      </div>
      <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{text}</span>
    </div>
  );
}
