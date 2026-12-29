"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { useErrorText } from "@/i18n/use-error-text";
import { AvatarImageError, cropLogo } from "@/lib/avatar-image";
import { APP_NAME_MAX_LENGTH, LOGO_INPUT_TYPES, LOGO_MAX_BYTES } from "@/lib/constants";
import { updateSettingsAction } from "@/server/actions/settings.actions";
import { type AppNameInput, appNameSchema } from "@/server/validation/settings.schema";

type SettingsFormProps = {
  appName: string;
  logoUrl: string | null;
};

const ACCEPT = LOGO_INPUT_TYPES.join(",");

/**
 * Impostazioni studio (A-15, A-16): nome dell'app e logo facoltativo, con l'anteprima di
 * come li vedono i clienti. Il logo si ritaglia quadrato nel browser prima del salvataggio.
 */
export function SettingsForm({ appName, logoUrl }: SettingsFormProps) {
  const t = useTranslations("settings");
  const tw = useTranslations("whatsapp");
  const errorText = useErrorText();
  const router = useRouter();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<AppNameInput>({
    resolver: zodResolver(appNameSchema),
    defaultValues: { appName },
  });
  const typedName = useWatch({ control, name: "appName" }) ?? "";
  const shownName = typedName.trim() || appName;

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const shownLogo = previewUrl ?? (removed ? null : logoUrl);

  async function handleFile(file: File | undefined) {
    setLogoError(null);
    if (!file) return;
    if (file.size > LOGO_MAX_BYTES) {
      setLogoError("settings.errors.logoTooLarge");
      return;
    }
    setPreparing(true);
    try {
      const cropped = await cropLogo(file);
      setLogo(cropped);
      setPreviewUrl(URL.createObjectURL(cropped));
      setRemoved(false);
    } catch (cause) {
      setLogoError(cause instanceof AvatarImageError ? cause.code : "settings.errors.logoOpen");
    } finally {
      setPreparing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function removeLogo() {
    setLogo(null);
    setPreviewUrl(null);
    setRemoved(true);
    setLogoError(null);
  }

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    const data = new FormData();
    data.set("appName", values.appName);
    data.set("removeLogo", removed && !logo ? "true" : "false");
    if (logo) data.set("logo", logo, logo.type === "image/png" ? "logo.png" : "logo.webp");
    startTransition(async () => {
      const result = await updateSettingsAction(data);
      if (!result.ok) {
        setServerError(errorText(result.error) ?? null);
        return;
      }
      toast.success(t("saved"));
      setLogo(null);
      setPreviewUrl(null);
      setRemoved(false);
      router.refresh();
    });
  });

  const logoErrorText = errorText(logoError ?? undefined);
  const hintId = `${inputId}-suggerimento`;
  const errorId = `${inputId}-errore`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <form
        onSubmit={onSubmit}
        noValidate
        className="flex flex-col gap-6 rounded-2xl border bg-card p-6"
        aria-labelledby="impostazioni-identita"
      >
        <h2 id="impostazioni-identita" className="text-lg font-semibold">
          {t("identityTitle")}
        </h2>
        {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}
        <FormField
          id="settings-appName"
          label={t("appName")}
          autoComplete="off"
          maxLength={APP_NAME_MAX_LENGTH}
          hint={t("appNameHint", { count: typedName.length, max: APP_NAME_MAX_LENGTH })}
          error={errors.appName?.message}
          {...register("appName")}
        />

        <fieldset className="flex flex-col gap-3">
          <legend className="pb-2 text-sm font-medium">{t("logo")}</legend>
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-secondary text-brand">
              {shownLogo ? (
                // eslint-disable-next-line @next/next/no-img-element -- anteprima locale o logo pubblico
                <img src={shownLogo} alt={t("logoPreviewAlt")} className="size-full object-cover" />
              ) : (
                <ImagePlus aria-hidden className="size-8" />
              )}
            </span>
            <div className="flex flex-col gap-2">
              {shownLogo ? null : <p className="text-sm text-muted-foreground">{t("noLogo")}</p>}
              <div className="flex flex-wrap gap-2">
                <input
                  ref={inputRef}
                  id={inputId}
                  type="file"
                  accept={ACCEPT}
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden
                  onChange={(event) => void handleFile(event.target.files?.[0])}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={preparing || pending}
                  aria-describedby={[hintId, logoErrorText ? errorId : null]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => inputRef.current?.click()}
                >
                  {preparing ? t("preparing") : shownLogo ? t("changeLogo") : t("uploadLogo")}
                </Button>
                {shownLogo ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={preparing || pending}
                    onClick={removeLogo}
                  >
                    {t("removeLogo")}
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
          <p id={hintId} className="text-sm text-muted-foreground">
            {t("logoHint")}
          </p>
          {logoErrorText ? (
            <p id={errorId} role="alert" className="text-sm font-medium text-destructive">
              {logoErrorText}
            </p>
          ) : null}
        </fieldset>

        <div>
          <Button type="submit" size="lg" disabled={pending || preparing}>
            {pending ? t("saving") : t("save")}
          </Button>
        </div>
      </form>

      <section
        aria-labelledby="impostazioni-anteprima"
        className="flex flex-col gap-5 rounded-2xl border bg-card p-6"
      >
        <h2 id="impostazioni-anteprima" className="text-lg font-semibold">
          {t("previewTitle")}
        </h2>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-muted-foreground">{t("previewMenu")}</h3>
          <div className="flex min-h-14 items-center gap-2 rounded-xl border bg-background px-4 text-xl font-semibold tracking-tight">
            {shownLogo ? (
              // eslint-disable-next-line @next/next/no-img-element -- anteprima
              <img src={shownLogo} alt="" className="size-8 shrink-0 rounded-lg object-cover" />
            ) : null}
            <span className="truncate">{shownName}</span>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-muted-foreground">{t("previewWhatsApp")}</h3>
          <p className="rounded-xl bg-success px-4 py-3 text-base">
            {tw("inviteMessage", {
              name: t("previewClientName"),
              appName: shownName,
              link: t("previewLink"),
            })}
          </p>
        </div>
      </section>
    </div>
  );
}
