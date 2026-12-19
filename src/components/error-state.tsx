"use client";

import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";

type ErrorStateProps = {
  title?: string;
  description?: string;
  onRetry?: () => void;
};

/** Messaggio d'errore con il tasto "Riprova". Usato dai file error.tsx. */
export function ErrorState({ title, description, onRetry }: ErrorStateProps) {
  const t = useTranslations("common.errorState");
  return (
    <section
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-2xl border bg-card px-6 py-12 text-center"
    >
      <span className="flex size-14 items-center justify-center rounded-full bg-peach text-foreground">
        <TriangleAlert aria-hidden className="size-7" />
      </span>
      <h2 className="text-lg font-semibold text-foreground">{title ?? t("title")}</h2>
      <p className="max-w-md text-base text-muted-foreground">{description ?? t("description")}</p>
      {onRetry ? (
        <div className="pt-2">
          <Button onClick={onRetry}>{t("retry")}</Button>
        </div>
      ) : null}
    </section>
  );
}
