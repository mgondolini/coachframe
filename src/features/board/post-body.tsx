import { type Mention, splitMentions } from "@/lib/mentions";
import { cn } from "@/lib/utils";

type PostBodyProps = { body: string; mentions: Mention[]; className?: string };

/** Testo di un post o di un commento con le menzioni evidenziate (B-05). */
export function PostBody({ body, mentions, className }: PostBodyProps) {
  return (
    <p className={cn("wrap-anywhere whitespace-pre-wrap", className)}>
      {splitMentions(body, mentions).map((segment, index) =>
        "mention" in segment ? (
          <span
            key={index}
            data-mention={segment.mention.id}
            className="rounded-md bg-secondary px-1 font-bold text-foreground"
          >
            {segment.text}
          </span>
        ) : (
          segment.text
        ),
      )}
    </p>
  );
}
