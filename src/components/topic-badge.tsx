import { cn } from "@/lib/utils";
import { TOPIC_COLORS, type TopicColor } from "@/lib/constants";

const COLOR_CLASSES: Record<TopicColor, string> = {
  wisteria: "bg-wisteria",
  peach: "bg-peach",
  aqua: "bg-aqua",
  butter: "bg-butter",
  sky: "bg-sky",
  rose: "bg-rose",
};

/** Colore salvato nel database: se non è della palette, si usa il primo. */
export function topicColor(value: string): TopicColor {
  return (TOPIC_COLORS as readonly string[]).includes(value) ? (value as TopicColor) : "wisteria";
}

/** Classe dello sfondo di un tema (chip, pallini, scelta del colore). */
export function topicColorClass(value: string): string {
  return COLOR_CLASSES[topicColor(value)];
}

/** Etichetta colorata di un tema (B-02, A-13): nome scritto dall'utente, non tradotto. */
export function TopicBadge({
  name,
  color,
  className,
}: {
  name: string;
  color: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center rounded-full px-2.5 py-0.5 text-sm font-medium text-foreground",
        topicColorClass(color),
        className,
      )}
    >
      {name}
    </span>
  );
}
