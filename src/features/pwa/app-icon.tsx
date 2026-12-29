import { LEAF_LEFT, LEAF_RIGHT } from "@/lib/brand-mark";
import { cn } from "@/lib/utils";

/**
 * Icona dell'app come compare sul telefono: il logo caricato, o le foglie su Deep Green.
 * Decorativa: il nome dell'app è sempre scritto accanto.
 */
export function AppIcon({ logoUrl, className }: { logoUrl: string | null; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand text-brand-foreground",
        className,
      )}
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo dal bucket pubblico, già ritagliato
        <img src={logoUrl} alt="" className="size-full object-cover" />
      ) : (
        <svg viewBox="-4 -4 40 40" className="size-full">
          <path d={LEAF_LEFT} className="fill-current" />
          <path d={LEAF_RIGHT} className="fill-cta" />
        </svg>
      )}
    </span>
  );
}
