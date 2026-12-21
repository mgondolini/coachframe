"use client";

import { CircleCheck, Download, Share, SquarePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { isStandalone } from "@/lib/push-device";

/** Evento di Chrome e Android per mostrare la richiesta di installazione. */
type InstallPromptEvent = Event & { prompt: () => Promise<void> };

/** "Installa l'app" (NF-02, NT-02): istruzioni per iPhone e Android, e il pulsante dove c'è. */
export function InstallGuide({ appName }: { appName: string }) {
  const t = useTranslations("install");
  const [installed, setInstalled] = useState(false);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const check = () => setInstalled(isStandalone());
    const timer = window.setTimeout(check, 0);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return (
    <div className="flex flex-col gap-6">
      {installed ? (
        <p
          role="status"
          className="flex items-start gap-2 rounded-xl bg-secondary p-4 text-base text-foreground"
        >
          <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
          {t("installed", { appName })}
        </p>
      ) : null}
      {prompt && !installed ? (
        <Button
          type="button"
          size="lg"
          className="self-start"
          onClick={() => {
            void prompt.prompt();
            setPrompt(null);
          }}
        >
          <Download aria-hidden data-icon="inline-start" />
          {t("installButton")}
        </Button>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="installa-iphone"
          className="flex flex-col gap-4 rounded-xl border bg-card p-6"
        >
          <h2 id="installa-iphone" className="text-lg font-semibold text-foreground">
            {t("iphone.title")}
          </h2>
          <ol className="flex list-decimal flex-col gap-3 pl-5 text-base text-foreground">
            <li>{t("iphone.step1")}</li>
            <li>
              {t.rich("iphone.step2", {
                icon: () => (
                  <Share aria-hidden className="mx-0.5 inline size-4 align-text-bottom" />
                ),
              })}
            </li>
            <li>
              {t.rich("iphone.step3", {
                icon: () => (
                  <SquarePlus aria-hidden className="mx-0.5 inline size-4 align-text-bottom" />
                ),
              })}
            </li>
            <li>{t("iphone.step4", { appName })}</li>
          </ol>
          <p className="text-sm text-muted-foreground">{t("iphone.note")}</p>
        </section>
        <section
          aria-labelledby="installa-android"
          className="flex flex-col gap-4 rounded-xl border bg-card p-6"
        >
          <h2 id="installa-android" className="text-lg font-semibold text-foreground">
            {t("android.title")}
          </h2>
          <ol className="flex list-decimal flex-col gap-3 pl-5 text-base text-foreground">
            <li>{t("android.step1")}</li>
            <li>{t("android.step2")}</li>
            <li>{t("android.step3")}</li>
            <li>{t("android.step4", { appName })}</li>
          </ol>
          <p className="text-sm text-muted-foreground">{t("android.note")}</p>
        </section>
      </div>
    </div>
  );
}
