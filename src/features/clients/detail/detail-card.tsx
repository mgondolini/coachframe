import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type DetailCardProps = {
  title: string;
  /** Azione accanto al titolo (es. "Modifica") o un chip di stato. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
};

/** Riquadro della scheda cliente con titolo h2. */
export function DetailCard({ title, aside, children, className }: DetailCardProps) {
  const id = `riquadro-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section
      aria-labelledby={id}
      className={cn("flex flex-col gap-4 rounded-2xl border bg-card p-5", className)}
    >
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id={id} className="text-lg font-semibold text-foreground">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Coppie etichetta e valore (dl). */
export function DetailList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-4 gap-y-3 text-base">
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="min-w-0 break-words text-foreground">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
