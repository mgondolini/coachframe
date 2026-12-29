"use client";

import { Download, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  INSTALL_BANNER_KEY,
  isSnoozeOver,
  promptInstall,
  readSnooze,
  snooze,
} from "@/lib/install-state";

import { useInstallState } from "./use-install-state";

/** "Non ora" e × lo nascondono per 14 giorni; dopo il terzo rifiuto non torna da solo. */
const SNOOZE_DAYS = 14;
const MAX_REFUSALS = 3;

/**
 * "Installa {appName} sul telefono" (NF-02, NT-02): in cima alla Bacheca, solo su telefono e
 * solo dal browser. Su Android, con la richiesta di sistema pronta, installa con un tocco.
 */
export function InstallBanner({ appName, installHref }: { appName: string; installHref: string }) {
  const t = useTranslations("install.banner");
  const state = useInstallState();
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    // localStorage c'è solo nel browser: il banner compare dopo il primo render.
    const timer = window.setTimeout(
      () => setHidden(!isSnoozeOver(readSnooze(INSTALL_BANNER_KEY), Date.now(), MAX_REFUSALS)),
      0,
    );
    return () => window.clearTimeout(timer);
  }, []);

  const mobile = state.platform === "ios" || state.platform === "android";
  if (!state.ready || hidden || state.installed || !mobile) return null;

  function dismiss() {
    snooze(INSTALL_BANNER_KEY, SNOOZE_DAYS);
    setHidden(true);
  }

  const direct = state.platform === "android" && state.canPrompt;

  return (
    <section
      aria-labelledby="banner-installa"
      className="relative flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-sm"
    >
      <div className="flex items-start gap-3 pr-10">
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-foreground"
        >
          <Download className="size-5" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 id="banner-installa" className="text-base">
            {t("title", { appName })}
          </h2>
          <p className="text-sm text-muted-foreground">{t("text")}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {direct ? (
          <Button
            type="button"
            onClick={() => {
              void promptInstall().then((accepted) => {
                if (accepted) setHidden(true);
              });
            }}
          >
            {t("install")}
          </Button>
        ) : (
          <Button asChild>
            <Link href={installHref}>{t("showMe")}</Link>
          </Button>
        )}
        <Button type="button" variant="link" className="min-h-11" onClick={dismiss}>
          {t("notNow")}
        </Button>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("close")}
        className="absolute top-2 right-2"
        onClick={dismiss}
      >
        <X aria-hidden />
      </Button>
    </section>
  );
}
