"use client";

import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

type ErrorStateProps = {
  title?: string;
  description?: string;
  onRetry?: () => void;
};

/** Messaggio d'errore con il tasto "Riprova". Usato dai file error.tsx. */
export function ErrorState({
  title = "Qualcosa non ha funzionato",
  description = "Non siamo riusciti a caricare questa pagina. Riprova tra qualche istante.",
  onRetry,
}: ErrorStateProps) {
  return (
    <section
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-2xl border bg-card px-6 py-12 text-center"
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-peach text-foreground">
        <TriangleAlert aria-hidden className="size-7" />
      </span>
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <p className="max-w-md text-base text-muted-foreground">{description}</p>
      {onRetry ? (
        <div className="pt-2">
          <Button onClick={onRetry}>Riprova</Button>
        </div>
      ) : null}
    </section>
  );
}
