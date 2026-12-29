import { cn } from "@/lib/utils";

type ProgressBarProps = {
  /** Nome accessibile della barra (es. "Avanzamento di Alimentazione"). */
  label: string;
  /** Testo accanto alla barra e letto dagli screen reader (es. "5 di 11 visti"). */
  text?: string;
  /** Percentuale da 0 a 100. */
  value: number;
  /** "inverse" su uno sfondo verde scuro: barra e testo chiari. */
  tone?: "default" | "inverse";
  className?: string;
};

/** Barra di avanzamento con il testo a destra. */
export function ProgressBar({ label, text, value, tone = "default", className }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        aria-valuetext={text}
        className={cn(
          "h-2 flex-1 overflow-hidden rounded-full",
          tone === "inverse" ? "bg-brand-foreground/25" : "bg-secondary",
        )}
      >
        <div
          className={cn(
            "h-full rounded-full",
            tone === "inverse" ? "bg-progress-on-brand" : "bg-progress",
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {text ? (
        <span
          className={cn(
            "shrink-0 text-sm tabular-nums",
            tone === "inverse" ? "text-brand-foreground" : "text-muted-foreground",
          )}
        >
          {text}
        </span>
      ) : null}
    </div>
  );
}
