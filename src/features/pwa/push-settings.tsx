"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { FormAlert } from "@/components/form-alert";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { enumKey } from "@/i18n/keys";
import { NOTIFICATION_PREFERENCES, type NotificationPreference } from "@/lib/constants";
import {
  currentSubscription,
  disablePush,
  enablePush,
  isAppleMobile,
  isPushSupported,
  isStandalone,
} from "@/lib/push-device";
import {
  pushStatusAction,
  saveNotificationPreferencesAction,
} from "@/server/actions/notifications.actions";

import { useDeviceName } from "./use-device-name";

type Preferences = Record<NotificationPreference, boolean>;
type Device = { deviceName: string; since: string };

type PushState =
  | { kind: "loading" }
  | { kind: "on"; device: Device }
  | { kind: "off" }
  | { kind: "denied" }
  | { kind: "install" }
  | { kind: "unsupported" };

async function detect(): Promise<PushState> {
  if (!isPushSupported()) {
    return { kind: isAppleMobile() && !isStandalone() ? "install" : "unsupported" };
  }
  if (Notification.permission === "denied") return { kind: "denied" };
  const subscription = await currentSubscription();
  if (!subscription) return { kind: "off" };
  const result = await pushStatusAction(subscription.endpoint);
  return result.ok && result.data ? { kind: "on", device: result.data } : { kind: "off" };
}

type PushSettingsProps = {
  /** Chiave pubblica VAPID; null se le push non sono configurate sul server. */
  publicKey: string | null;
  installHref: string;
  appName: string;
  preferences: Preferences;
};

/**
 * Profilo › Notifiche (NT-02): stato delle push su questo dispositivo, i quattro interruttori
 * (valgono per l'account, li legge il servizio notifiche prima di ogni invio) e il link per
 * installare l'app su un altro telefono.
 */
export function PushSettings({ publicKey, installHref, appName, preferences }: PushSettingsProps) {
  const t = useTranslations("profile.push");
  const format = useFormatter();
  const deviceName = useDeviceName();
  const [state, setState] = useState<PushState>({ kind: "loading" });
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const [prefs, setPrefs] = useState(preferences);
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    let active = true;
    void detect().then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, []);

  function turnOn(key: string) {
    setFailed(false);
    startTransition(async () => {
      const result = await enablePush(key, deviceName());
      if (result === "failed") setFailed(true);
      setState(result === "denied" ? { kind: "denied" } : await detect());
    });
  }

  function turnOff() {
    setFailed(false);
    startTransition(async () => {
      const ok = await disablePush();
      if (!ok) setFailed(true);
      setState({ kind: "off" });
    });
  }

  function toggle(key: NotificationPreference, value: boolean) {
    const previous = prefs;
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    startSaving(async () => {
      const result = await saveNotificationPreferencesAction(next);
      if (!result.ok) {
        setPrefs(previous);
        toast.error(t("saveError"));
      }
    });
  }

  const status =
    state.kind === "loading"
      ? t("checking")
      : !publicKey
        ? t("notConfigured")
        : state.kind === "off"
          ? t("off")
          : state.kind === "denied"
            ? t("denied", { appName })
            : state.kind === "install"
              ? t("install")
              : state.kind === "unsupported"
                ? t("unsupported")
                : null;

  return (
    <div className="flex flex-col gap-4">
      {failed ? <FormAlert tone="error">{t("error")}</FormAlert> : null}
      <div className="flex flex-col divide-y rounded-2xl border bg-card">
        <div className="flex flex-wrap items-center gap-3 p-4">
          {state.kind === "on" ? (
            <>
              <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-sage" />
              <p role="status" className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold text-foreground">{t("on")}</span>
                <span className="text-sm text-muted-foreground">
                  {t("onDetails", {
                    device: state.device.deviceName || t("thisDevice"),
                    date: format.dateTime(new Date(state.device.since), "day"),
                  })}
                </span>
              </p>
              <Button type="button" variant="link" disabled={pending} onClick={turnOff}>
                {pending ? t("working") : t("disable")}
              </Button>
            </>
          ) : (
            <>
              <p role="status" className="min-w-0 flex-1 text-base text-foreground">
                {status}
              </p>
              {publicKey && state.kind === "off" ? (
                <Button type="button" disabled={pending} onClick={() => turnOn(publicKey)}>
                  {pending ? t("working") : t("enable")}
                </Button>
              ) : null}
            </>
          )}
        </div>
        <fieldset disabled={saving} className="contents">
          <legend className="sr-only">{t("preferencesTitle")}</legend>
          {NOTIFICATION_PREFERENCES.map((key) => {
            const id = `preferenza-${key}`;
            return (
              <div key={key} className="flex items-center gap-3 px-4 py-2">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span id={id} className="font-semibold text-foreground">
                    {t(`preference.${enumKey(key)}.title`)}
                  </span>
                  <span id={`${id}-hint`} className="text-sm text-muted-foreground">
                    {t(`preference.${enumKey(key)}.hint`)}
                  </span>
                </div>
                <Switch
                  checked={prefs[key]}
                  aria-labelledby={id}
                  aria-describedby={`${id}-hint`}
                  onCheckedChange={(value) => toggle(key, value)}
                />
              </div>
            );
          })}
        </fieldset>
      </div>
      <p className="rounded-2xl bg-secondary p-4 text-sm text-foreground">{t("preferencesHint")}</p>
      <Link
        href={installHref}
        className="inline-flex min-h-11 items-center self-start text-base font-semibold text-foreground underline underline-offset-4"
      >
        {t("installLink")}
      </Link>
    </div>
  );
}
