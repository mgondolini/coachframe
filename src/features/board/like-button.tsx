"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { useErrorText } from "@/i18n/use-error-text";
import { cn } from "@/lib/utils";
import { setLikedAction } from "@/server/actions/posts.actions";

type LikeState = { liked: boolean; count: number };

/**
 * "Mi piace" (B-04) e il suo stato: cambia subito e torna indietro se il server dice di no.
 * I Mi piace degli altri si aggiornano al prossimo caricamento della pagina.
 */
export function useLike(target: "post" | "comment", id: string, initial: LikeState) {
  const errorText = useErrorText();
  const [state, setState] = useState(initial);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const previous = state;
    const next = { liked: !state.liked, count: state.count + (state.liked ? -1 : 1) };
    setState(next);
    startTransition(async () => {
      const result = await setLikedAction({ target, id, liked: next.liked });
      if (!result.ok) {
        setState(previous);
        toast.error(errorText(result.error) ?? "");
      }
    });
  }

  return { ...state, pending, toggle };
}

type LikeButtonProps = {
  liked: boolean;
  disabled?: boolean;
  onToggle: () => void;
  /** Di cosa: "Mi piace al post di Sara". */
  label: string;
  variant?: "bar" | "inline";
};

export function LikeButton({ liked, disabled, onToggle, label, variant = "bar" }: LikeButtonProps) {
  const t = useTranslations("board.likes");
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={liked}
      aria-label={label}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-[14px] font-bold text-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
        variant === "bar" ? "flex-1 text-sm" : "px-2 text-sm",
      )}
    >
      <Heart aria-hidden className={cn("size-5", liked && "fill-primary")} />
      {t("like")}
    </button>
  );
}
