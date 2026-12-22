import { useTranslations } from "next-intl";

import { RichTextView } from "@/components/rich-text";
import type { RichDoc } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

/**
 * Nota della coach (V-04): testo ricco con i soli formati ammessi. Da lg in su si chiama
 * "Nota per te" ed è una card bianca larga al massimo 820 px; sotto lg resta come prima.
 */
export function CoachNote({ note, className }: { note: RichDoc; className?: string }) {
  const t = useTranslations("videos.client");
  return (
    <section
      aria-labelledby="nota-coach"
      className={cn(
        "flex flex-col gap-2 rounded-2xl bg-secondary p-5 lg:max-w-[820px] lg:border lg:bg-card",
        className,
      )}
    >
      <h2 id="nota-coach" className="font-semibold text-foreground">
        <span className="lg:hidden">{t("coachNote")}</span>
        <span className="hidden lg:inline">{t("player.noteTitle")}</span>
      </h2>
      <RichTextView doc={note} />
    </section>
  );
}
