"use client";

import { BellOff, BellRing } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";

import { FormAlert } from "@/components/form-alert";
import { Button } from "@/components/ui/button";
import { pushStatusAction } from "@/server/actions/notifications.actions";

import {
  currentSubscription,
  disablePush,
  enablePush,
  isAppleMobile,
  isPushSupported,
  isStandalone,
} from "@/lib/push-device";

type PushState = "loading" | "on" | "off" | "denied" | "install" | "unsupported";

async function detect(): Promise<PushState> {
  if (!isPushSupported()) return isAppleMobile() && !isStandalone() ? "install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  const subscription = await currentSubscription();
  if (!subscription) return "off";
  const result = await pushStatusAction(subscription.endpoint);
  return result.ok && result.data ? "on" : "off";
}

type PushSettingsProps = {
  /** Chiave pubblica VAPID; null se le push non sono configurate sul server. */
  publicKey: string | null;
  installHref: string;
};

/** "Notifiche su questo dispositivo" nel Profilo (NT-02): attiva e disattiva le push. */
export function PushSettings({ publicKey, installHref }: PushSettingsProps) {
  const t = useTranslations("profile.push");
  const [state, setState] = useState<PushState>("loading");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    void detect().then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, []);

  function toggle(enable: boolean) {
    setFailed(false);
    startTransition(async () => {
      if (enable && publicKey) {
        const result = await enablePush(publicKey);
        if (result === "failed") setFailed(true);
        setState(result === "enabled" ? "on" : result === "denied" ? "denied" : "off");
      } else {
        const ok = await disablePush();
        if (!ok) setFailed(true);
        setState("off");
      }
    });
  }

  const status =
    state === "loading"
      ? t("checking")
      : !publicKey
        ? t("notConfigured")
        : state === "on"
          ? t("on")
          : state === "off"
            ? t("off")
            : state === "denied"
              ? t("denied")
              : state === "install"
                ? t("install")
                : t("unsupported");

  return (
    <div className="flex flex-col gap-4">
      {failed ? <FormAlert tone="error">{t("error")}</FormAlert> : null}
      <p role="status" className="flex items-start gap-2 text-base text-foreground">
        {state === "on" ? (
          <BellRing aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
        ) : (
          <BellOff aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        )}
        <span>{status}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {publicKey && (state === "off" || state === "on") ? (
          <Button
            type="button"
            variant={state === "on" ? "outline" : "default"}
            disabled={pending}
            onClick={() => toggle(state === "off")}
          >
            {pending ? t("working") : state === "on" ? t("disable") : t("enable")}
          </Button>
        ) : null}
        <Button asChild variant="outline">
          <Link href={installHref}>{t("installLink")}</Link>
        </Button>
      </div>
    </div>
  );
}
