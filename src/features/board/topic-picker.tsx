"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { topicColorClass } from "@/components/topic-badge";
import { CONTROL_HIT_AREA } from "@/components/ui/control";
import { POST_TOPICS_MAX } from "@/lib/constants";
import { cn } from "@/lib/utils";

export type PickerTopic = { id: string; name: string; color: string };

type TopicPickerProps = {
  topics: PickerTopic[];
  value: string[];
  onChange: (ids: string[]) => void;
  /** Testo del gruppo, letto dallo screen reader e visibile se showLegend. */
  legend: string;
  showLegend?: boolean;
  describedBy?: string;
  disabled?: boolean;
  /** Sotto i 768 px: chip da 36 px in una riga che scorre in orizzontale. */
  scroll?: boolean;
};

/** Temi di un post (B-01): da 1 a 3, a chip senza #. Arrivati a 3 gli altri si disattivano. */
export function TopicPicker({
  topics,
  value,
  onChange,
  legend,
  showLegend = false,
  describedBy,
  disabled = false,
  scroll = false,
}: TopicPickerProps) {
  const t = useTranslations("board.picker");
  const full = value.length >= POST_TOPICS_MAX;

  function toggle(id: string) {
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  }

  return (
    <fieldset aria-describedby={describedBy} className="flex min-w-0 flex-col gap-2">
      <legend className={cn(showLegend ? "mb-2 text-sm font-medium" : "sr-only")}>{legend}</legend>
      <div
        className={cn(
          "flex flex-wrap gap-2",
          // py-1: lo spazio per l'area di tocco di 44 px intorno ai chip da 36.
          scroll &&
            "max-md:-mx-1 max-md:flex-nowrap max-md:overflow-x-auto max-md:px-1 max-md:py-1",
        )}
      >
        {topics.map((topic) => {
          const selected = value.includes(topic.id);
          return (
            <button
              key={topic.id}
              type="button"
              aria-pressed={selected}
              disabled={disabled || (full && !selected)}
              onClick={() => toggle(topic.id)}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
                scroll && cn("max-md:min-h-9 max-md:shrink-0 max-md:px-3.5", CONTROL_HIT_AREA),
                selected
                  ? cn(topicColorClass(topic.color), "border-foreground")
                  : "border-border bg-card hover:bg-muted",
              )}
            >
              {selected ? <Check aria-hidden className="size-4" /> : null}
              {topic.name}
            </button>
          );
        })}
      </div>
      <span className="sr-only" aria-live="polite">
        {t("selected", { count: value.length, max: POST_TOPICS_MAX })}
      </span>
    </fieldset>
  );
}
