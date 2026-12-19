import { useTranslations } from "next-intl";

import { splitNoteLinks } from "@/lib/client-videos";

/** "Nota della coach" (V-04): testo con a capo e link cliccabili. */
export function CoachNote({ note }: { note: string }) {
  const t = useTranslations("videos.client");
  return (
    <section
      aria-labelledby="nota-coach"
      className="flex flex-col gap-2 rounded-2xl bg-secondary p-5"
    >
      <h2 id="nota-coach" className="font-semibold text-foreground">
        {t("coachNote")}
      </h2>
      <p className="text-base break-words whitespace-pre-line text-foreground">
        {splitNoteLinks(note).map((part, index) =>
          part.type === "text" ? (
            part.text
          ) : (
            <a
              key={index}
              href={part.href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-brand underline underline-offset-4"
            >
              {part.href}
            </a>
          ),
        )}
      </p>
    </section>
  );
}
