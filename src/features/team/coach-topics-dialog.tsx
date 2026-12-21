"use client";

import { Tags } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { TopicBadge } from "@/components/topic-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useServerAction } from "@/components/use-server-action";
import { setCoachTopicsAction } from "@/server/actions/team.actions";
import type { Topic } from "@/server/services/coaches.service";

/**
 * "Temi seguiti" di un coach (A-13): scelta multipla, solo l'admin. Chi segue un tema viene
 * proposto come coach di riferimento per quel tema.
 */
export function CoachTopicsDialog({
  coachId,
  name,
  topics,
  selected,
}: {
  coachId: string;
  name: string;
  topics: Topic[];
  selected: string[];
}) {
  const t = useTranslations("team.topics");
  const tc = useTranslations("common.actions");
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>(selected);
  const { pending, run } = useServerAction();

  function toggle(id: string, checked: boolean) {
    setChosen((current) =>
      checked ? [...current, id] : current.filter((topicId) => topicId !== id),
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (next) setChosen(selected);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label={t("editFor", { name })}>
          <Tags aria-hidden data-icon="inline-start" />
          {t("edit")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">{t("dialogTitle", { name })}</DialogTitle>
          <DialogDescription className="text-base">{t("dialogDescription")}</DialogDescription>
        </DialogHeader>
        <form
          id={`temi-${coachId}`}
          onSubmit={(event) => {
            event.preventDefault();
            run(() => setCoachTopicsAction({ coachId, topicIds: chosen }), t("saved"), {
              onDone: () => setOpen(false),
            });
          }}
        >
          <fieldset className="flex flex-col gap-1">
            <legend className="sr-only">{t("legend")}</legend>
            {topics.map((topic) => (
              <label
                key={topic.id}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-muted"
              >
                <input
                  type="checkbox"
                  className="size-5 accent-brand"
                  checked={chosen.includes(topic.id)}
                  onChange={(event) => toggle(topic.id, event.target.checked)}
                />
                <TopicBadge name={topic.name} color={topic.color} />
              </label>
            ))}
          </fieldset>
        </form>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" size="lg" disabled={pending}>
              {tc("cancel")}
            </Button>
          </DialogClose>
          <Button type="submit" form={`temi-${coachId}`} size="lg" disabled={pending}>
            {pending ? tc("saving") : t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
