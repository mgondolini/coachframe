import { useTranslations } from "next-intl";

import { RichTextView } from "@/components/rich-text";
import type { RichDoc } from "@/lib/rich-text";

/** "Nota della coach" (V-04): testo ricco con i soli formati ammessi. */
export function CoachNote({ note }: { note: RichDoc }) {
  const t = useTranslations("videos.client");
  return (
    <section
      aria-labelledby="nota-coach"
      className="flex flex-col gap-2 rounded-2xl bg-secondary p-5"
    >
      <h2 id="nota-coach" className="font-semibold text-foreground">
        {t("coachNote")}
      </h2>
      <RichTextView doc={note} />
    </section>
  );
}
