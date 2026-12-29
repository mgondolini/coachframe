"use client";

import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { countVisit, isSnoozeOver, PUSH_BANNER_KEY, readSnooze, snooze } from "@/lib/install-state";
import { currentSubscription, enablePush } from "@/lib/push-device";

import { useDeviceName } from "./use-device-name";
import { useInstallState } from "./use-install-state";

/** "Più tardi" lo nasconde per 7 giorni. */
const SNOOZE_DAYS = 7;
/** Mai al primo accesso: dalla seconda visita. */
const MIN_VISITS = 2;

/**
 * "Attiva le notifiche" (NT-02): in cima alla prima pagina (Bacheca per i clienti, Clienti per
 * lo staff) solo nell'app installata (o su computer
 * con le push), con il permesso ancora da chiedere e dalla seconda visita. Su iPhone, dal
 * browser, non compare mai: lì le push funzionano solo dall'app sulla schermata Home.
 */
export function PushPromptBanner({
  publicKey,
  audience,
}: {
  publicKey: string | null;
  /** Cosa arriva: per i clienti i messaggi dei coach e i video, per lo staff le segnalazioni. */
  audience: "client" | "staff";
}) {
  const t = useTranslations("pushPrompt");
  const state = useInstallState();
  const deviceName = useDeviceName();
  const [eligible, setEligible] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    const visits = countVisit();
    void currentSubscription().then((subscription) => {
      if (!active) return;
      setEligible(
        !subscription &&
          visits >= MIN_VISITS &&
          isSnoozeOver(readSnooze(PUSH_BANNER_KEY), Date.now()),
      );
    });
    return () => {
      active = false;
    };
  }, []);

  const where = state.installed || state.platform === "desktop";
  if (
    !publicKey ||
    !state.ready ||
    !eligible ||
    !where ||
    !state.pushSupported ||
    state.permission !== "default"
  ) {
    return null;
  }

  function enable(key: string) {
    startTransition(async () => {
      const result = await enablePush(key, deviceName());
      if (result === "enabled") toast.success(t("enabled"));
      else if (result === "denied") toast(t("denied"));
      else toast.error(t("failed"));
      setEligible(false);
    });
  }

  return (
    <section
      aria-labelledby="banner-notifiche"
      className="flex flex-col gap-4 rounded-2xl bg-brand p-4 text-brand-foreground"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"
        >
          <Bell className="size-5" />
        </span>
        <div className="flex flex-col gap-1">
          <h2 id="banner-notifiche" className="text-base">
            {t("title")}
          </h2>
          <p className="text-sm text-on-brand-muted">
            {audience === "staff" ? t("staffText") : t("text")}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" disabled={pending} onClick={() => enable(publicKey)}>
          {pending ? t("enabling") : t("enable")}
        </Button>
        <Button
          type="button"
          variant="link"
          className="min-h-11 text-brand-foreground"
          onClick={() => {
            snooze(PUSH_BANNER_KEY, SNOOZE_DAYS);
            setEligible(false);
          }}
        >
          {t("later")}
        </Button>
      </div>
    </section>
  );
}
