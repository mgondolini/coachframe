import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type PageContainerProps = {
  children: ReactNode;
  /** Aggiunte dell'area, per esempio gli spazi sotto lg del cliente. */
  className?: string;
};

/**
 * Contenitore delle pagine, uguale per admin e cliente: larghezza massima, margini laterali
 * e spazio sopra e sotto. È anche il bersaglio del link "Vai al contenuto".
 */
export function PageContainer({ children, className }: PageContainerProps) {
  return (
    <main
      id="contenuto"
      tabIndex={-1}
      className={cn(
        "mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:px-8 lg:px-10",
        className,
      )}
    >
      {children}
    </main>
  );
}
