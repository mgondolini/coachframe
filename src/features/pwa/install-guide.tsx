"use client";

import {
  ChevronLeft,
  CircleCheck,
  Copy,
  Download,
  EllipsisVertical,
  Heart,
  MonitorDown,
  Share,
  SquarePlus,
  BookOpen,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { QrCode } from "@/components/qr-code";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { promptInstall } from "@/lib/install-state";

import { AppIcon } from "./app-icon";
import { useInstallState } from "./use-install-state";

type Guide = "ios" | "android";

type InstallGuideProps = {
  appName: string;
  logoUrl: string | null;
  /** Profilo › Notifiche dell'area. */
  notificationsHref: string;
};

/**
 * "Installa l'app" (NF-02, NT-02): guida per iPhone e Android, preimpostata sul telefono in
 * uso; su computer un codice QR per aprirla dal telefono.
 */
export function InstallGuide({ appName, logoUrl, notificationsHref }: InstallGuideProps) {
  const t = useTranslations("install");
  const state = useInstallState();
  const [chosen, setChosen] = useState<Guide | null>(null);
  const guide: Guide = chosen ?? (state.platform === "android" ? "android" : "ios");

  if (state.ready && state.installed && state.platform !== "desktop") {
    return (
      <section
        role="status"
        className="flex flex-col items-start gap-3 rounded-2xl bg-secondary p-6 text-foreground"
      >
        <h2 className="flex items-center gap-2 text-lg">
          <CircleCheck aria-hidden className="size-6 shrink-0 text-brand" />
          {t("installedTitle", { appName })}
        </h2>
        <p className="text-base">{t("installedText")}</p>
        <Button asChild variant="outline">
          <Link href={notificationsHref}>{t("notificationsLink")}</Link>
        </Button>
      </section>
    );
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      {state.ready && state.platform === "desktop" ? (
        <DesktopCard appName={appName} canPrompt={state.canPrompt} installed={state.installed} />
      ) : null}
      <Tabs value={guide} onValueChange={(value) => setChosen(value as Guide)}>
        <TabsList aria-label={t("phone")} className="w-full">
          <TabsTrigger value="ios" className="min-h-11 flex-1">
            {t("iphoneTab")}
          </TabsTrigger>
          <TabsTrigger value="android" className="min-h-11 flex-1">
            {t("androidTab")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="ios" className="flex flex-col gap-4 pt-2">
          {state.ready && state.platform === "ios" && state.browser !== "safari" ? (
            <SafariNotice />
          ) : null}
          <IosSteps appName={appName} logoUrl={logoUrl} />
        </TabsContent>
        <TabsContent value="android" className="flex flex-col gap-4 pt-2">
          {state.canPrompt && state.platform !== "desktop" ? (
            <AndroidInstallCard appName={appName} logoUrl={logoUrl} />
          ) : null}
          <AndroidSteps appName={appName} logoUrl={logoUrl} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SafariNotice() {
  const t = useTranslations("install.iphone");
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  }
  return (
    <div
      role="note"
      className="flex flex-col gap-3 rounded-2xl bg-secondary p-4 text-foreground sm:flex-row sm:items-center"
    >
      <p className="flex-1 text-base">
        <strong className="font-semibold">{t("safariTitle")}</strong> {t("safariText")}
      </p>
      <Button type="button" variant="outline" onClick={() => void copy()}>
        <Copy aria-hidden data-icon="inline-start" />
        {t("copyLink")}
      </Button>
    </div>
  );
}

function Step({
  number,
  title,
  text,
  children,
}: {
  number: number;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-foreground"
        >
          {number}
        </span>
        <div className="flex flex-col gap-0.5">
          <h3 className="text-base">{title}</h3>
          <p className="text-sm text-muted-foreground">{text}</p>
        </div>
      </div>
      <div aria-hidden>{children}</div>
    </li>
  );
}

function HomeScreenIcon({ appName, logoUrl }: { appName: string; logoUrl: string | null }) {
  const t = useTranslations("install");
  return (
    <div className="flex items-center gap-3">
      <AppIcon logoUrl={logoUrl} />
      <span className="flex flex-col">
        <span className="font-semibold text-foreground">{appName}</span>
        <span className="text-sm text-muted-foreground">{t("homeScreen")}</span>
      </span>
    </div>
  );
}

function IosSteps({ appName, logoUrl }: { appName: string; logoUrl: string | null }) {
  const t = useTranslations("install.iphone");
  return (
    <>
      <ol className="flex flex-col gap-3">
        <Step number={1} title={t("step1Title")} text={t("step1Text")}>
          <div className="flex items-center justify-around rounded-xl bg-muted px-4 py-2 text-muted-foreground">
            <ChevronLeft className="size-5" />
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Share className="size-5" />
            </span>
            <BookOpen className="size-5" />
          </div>
        </Step>
        <Step number={2} title={t("step2Title")} text={t("step2Text")}>
          <div className="flex flex-col gap-1 rounded-xl bg-muted p-1.5 text-sm">
            <span className="flex items-center justify-between rounded-lg px-3 py-2 text-muted-foreground">
              {t("step2Favorites")}
              <Heart className="size-4" />
            </span>
            <span className="flex items-center justify-between rounded-lg border-2 border-brand bg-card px-3 py-2 font-semibold text-foreground">
              {t("step2Option")}
              <SquarePlus className="size-4" />
            </span>
          </div>
        </Step>
        <Step number={3} title={t("step3Title")} text={t("step3Text", { appName })}>
          <HomeScreenIcon appName={appName} logoUrl={logoUrl} />
        </Step>
      </ol>
      <p className="text-sm text-muted-foreground">{t("note")}</p>
    </>
  );
}

function AndroidInstallCard({ appName, logoUrl }: { appName: string; logoUrl: string | null }) {
  const t = useTranslations("install.android");
  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-brand p-4 text-brand-foreground">
      <div className="flex items-center gap-3">
        <AppIcon logoUrl={logoUrl} className="bg-brand-foreground/10" />
        <span className="flex flex-col">
          <span className="font-heading text-lg">{appName}</span>
          <span className="text-sm text-on-brand-muted">{t("cardText")}</span>
        </span>
      </div>
      <Button type="button" size="lg" onClick={() => void promptInstall()}>
        <Download aria-hidden data-icon="inline-start" />
        {t("installButton", { appName })}
      </Button>
    </section>
  );
}

function AndroidSteps({ appName, logoUrl }: { appName: string; logoUrl: string | null }) {
  const t = useTranslations("install.android");
  return (
    <section aria-labelledby="android-senza-pulsante" className="flex flex-col gap-3">
      <h2
        id="android-senza-pulsante"
        className="text-sm font-bold tracking-wide text-muted-foreground uppercase"
      >
        {t("noButton")}
      </h2>
      <ol className="flex flex-col gap-3">
        <Step number={1} title={t("step1Title")} text={t("step1Text")}>
          <div className="flex items-center justify-end gap-3 rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground">
            <span className="flex-1 truncate">{appName}</span>
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <EllipsisVertical className="size-5" />
            </span>
          </div>
        </Step>
        <Step number={2} title={t("step2Title")} text={t("step2Text")}>
          <HomeScreenIcon appName={appName} logoUrl={logoUrl} />
        </Step>
      </ol>
    </section>
  );
}

function DesktopCard({
  appName,
  canPrompt,
  installed,
}: {
  appName: string;
  canPrompt: boolean;
  installed: boolean;
}) {
  const t = useTranslations("install.desktop");
  const url = `${window.location.origin}/app/installa`;
  return (
    <section
      aria-labelledby="installa-desktop"
      className="flex flex-col gap-6 rounded-2xl border bg-card p-6 sm:flex-row sm:items-center"
    >
      <QrCode value={url} label={t("qrLabel")} className="size-40 shrink-0 rounded-lg" />
      <div className="flex flex-col gap-3">
        <h2 id="installa-desktop" className="text-lg">
          {t("title", { appName })}
        </h2>
        <p className="text-base text-muted-foreground">{t("text")}</p>
        {installed ? null : (
          <>
            <h3 className="text-base">{t("computerTitle")}</h3>
            <p className="text-sm text-muted-foreground">
              {t.rich("computerText", {
                icon: () => (
                  <MonitorDown aria-hidden className="mx-0.5 inline size-4 align-text-bottom" />
                ),
              })}
            </p>
            {canPrompt ? (
              <Button
                type="button"
                variant="outline"
                className="self-start"
                onClick={() => void promptInstall()}
              >
                <Download aria-hidden data-icon="inline-start" />
                {t("installButton")}
              </Button>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
