"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, ImageOff, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useErrorText } from "@/i18n/use-error-text";
import {
  VIDEO_NOTE_MAX_LENGTH,
  VIDEO_STATUS_VALUES,
  VIDEO_TITLE_MAX_LENGTH,
} from "@/lib/constants";
import type { ModuleOption } from "@/lib/modules";
import { createVideoAction, verifyYouTubeAction } from "@/server/actions/videos.actions";
import {
  type AddVideoInput,
  type AddVideoOutput,
  addVideoSchema,
  youtubeUrlField,
} from "@/server/validation/videos.schema";

const SELECT_CLASSES =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm";

type Verified = { youtubeId: string; title: string; thumbnailUrl: string; url: string };

/**
 * "Aggiungi video" (A-10): link YouTube con "Verifica" (titolo e anteprima da oEmbed),
 * titolo, modulo, nota e pubblicazione; a destra l'anteprima come la vedranno i clienti.
 */
export function AddVideoForm({
  modules,
  defaultModuleId,
}: {
  modules: ModuleOption[];
  defaultModuleId: string;
}) {
  const t = useTranslations("videos.add");
  const errorText = useErrorText();
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [verified, setVerified] = useState<Verified | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [verifying, startVerify] = useTransition();
  const [saving, startSave] = useTransition();
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<AddVideoInput, unknown, AddVideoOutput>({
    resolver: zodResolver(addVideoSchema),
    defaultValues: {
      youtubeId: "",
      title: "",
      moduleId: defaultModuleId,
      note: "",
      status: "published",
    },
  });
  const title = useWatch({ control, name: "title" }) ?? "";
  const note = useWatch({ control, name: "note" }) ?? "";
  const moduleId = useWatch({ control, name: "moduleId" });
  const chosen = modules.find((option) => option.id === moduleId);

  function verify() {
    setUrlError(null);
    setServerError(null);
    const parsed = youtubeUrlField.safeParse(url);
    if (!parsed.success) {
      setUrlError(parsed.error.issues[0]?.message ?? null);
      return;
    }
    startVerify(async () => {
      const result = await verifyYouTubeAction(url);
      if (!result.ok) {
        setVerified(null);
        setValue("youtubeId", "");
        setUrlError(result.error);
        return;
      }
      setVerified({ ...result.data, url });
      setValue("youtubeId", result.data.youtubeId, { shouldValidate: true });
      // Il titolo letto da YouTube, se la coach non ne ha già scritto uno.
      if (!title.trim()) setValue("title", result.data.title.slice(0, VIDEO_TITLE_MAX_LENGTH));
    });
  }

  function changeUrl(value: string) {
    setUrl(value);
    // Link cambiato dopo la verifica: va verificato di nuovo.
    if (verified && value.trim() !== verified.url.trim()) {
      setVerified(null);
      setValue("youtubeId", "");
    }
  }

  const onSubmit = handleSubmit(
    (values) => {
      setServerError(null);
      startSave(async () => {
        const result = await createVideoAction(values);
        if (!result.ok) {
          setServerError(errorText(result.error) ?? null);
          return;
        }
        toast.success(t("saved", { title: result.data.title }));
        router.push(`/admin/video?modulo=${result.data.moduleId}`);
      });
    },
    // Al salvataggio conta l'errore del modulo (es. "Premi Verifica"), non quello di prima.
    () => setUrlError(null),
  );

  const shownUrlError = errorText(urlError ?? errors.youtubeId?.message);
  const optionLabel = (option: ModuleOption) =>
    option.parentTitle
      ? t("moduleOption", { parent: option.parentTitle, title: option.title })
      : option.title;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <form
        onSubmit={onSubmit}
        noValidate
        aria-labelledby="aggiungi-video-titolo"
        className="flex flex-col gap-6 rounded-2xl border bg-card p-6"
      >
        <h2 id="aggiungi-video-titolo" className="text-lg font-semibold">
          {t("title")}
        </h2>
        {serverError ? <FormAlert tone="error">{serverError}</FormAlert> : null}

        <div className="flex flex-col gap-2">
          <Label htmlFor="video-url">{t("url")}</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="video-url"
              type="url"
              inputMode="url"
              autoComplete="off"
              value={url}
              onChange={(event) => changeUrl(event.target.value)}
              onKeyDown={(event) => {
                // Invio nel campo del link verifica, non salva.
                if (event.key === "Enter") {
                  event.preventDefault();
                  verify();
                }
              }}
              aria-invalid={shownUrlError ? true : undefined}
              aria-describedby={["video-url-nota", shownUrlError ? "video-url-errore" : null]
                .filter(Boolean)
                .join(" ")}
            />
            <Button type="button" variant="outline" disabled={verifying} onClick={verify}>
              {verifying ? (
                <Loader2 aria-hidden data-icon="inline-start" className="animate-spin" />
              ) : null}
              {verifying ? t("verifying") : t("verify")}
            </Button>
          </div>
          <p id="video-url-nota" className="text-sm text-muted-foreground">
            {t("urlHint")}
          </p>
          {shownUrlError ? (
            <p id="video-url-errore" className="text-sm font-medium text-destructive">
              {shownUrlError}
            </p>
          ) : null}
          <p role="status" className="sr-only">
            {verified ? t("found") : ""}
          </p>
          {verified ? (
            <div className="flex items-center gap-3 rounded-xl border bg-background p-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- anteprima pubblica di YouTube */}
              <img
                src={verified.thumbnailUrl}
                alt=""
                width={96}
                height={54}
                className="h-[54px] w-24 shrink-0 rounded-lg object-cover"
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{verified.title}</span>
                <span className="text-sm text-muted-foreground">{t("found")}</span>
              </div>
              <Badge variant="aqua">
                <CircleCheck aria-hidden />
                {t("linked")}
              </Badge>
            </div>
          ) : null}
        </div>

        <FormField
          id="video-title"
          label={t("titleLabel")}
          autoComplete="off"
          maxLength={VIDEO_TITLE_MAX_LENGTH}
          hint={t("titleHint", { count: title.length, max: VIDEO_TITLE_MAX_LENGTH })}
          error={errors.title?.message}
          {...register("title")}
        />

        <div className="flex flex-col gap-2">
          <Label htmlFor="video-module">{t("module")}</Label>
          <select
            id="video-module"
            className={SELECT_CLASSES}
            aria-invalid={errors.moduleId ? true : undefined}
            aria-describedby={errors.moduleId ? "video-module-errore" : undefined}
            {...register("moduleId")}
          >
            <option value="" disabled>
              {t("chooseModule")}
            </option>
            {modules.map((option) => (
              <option key={option.id} value={option.id}>
                {optionLabel(option)}
              </option>
            ))}
          </select>
          {errors.moduleId?.message ? (
            <p id="video-module-errore" className="text-sm font-medium text-destructive">
              {errorText(errors.moduleId.message)}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="video-note">{t("note")}</Label>
          <Textarea
            id="video-note"
            rows={4}
            maxLength={VIDEO_NOTE_MAX_LENGTH}
            aria-describedby="video-note-nota"
            aria-invalid={errors.note ? true : undefined}
            {...register("note")}
          />
          <p id="video-note-nota" className="text-sm text-muted-foreground">
            {errors.note?.message
              ? errorText(errors.note.message)
              : t("noteHint", { count: note.length, max: VIDEO_NOTE_MAX_LENGTH })}
          </p>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className="pb-2 text-sm font-medium">{t("publish")}</legend>
          {VIDEO_STATUS_VALUES.map((status) => (
            <label
              key={status}
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 has-checked:border-brand has-checked:bg-secondary"
            >
              <input
                type="radio"
                value={status}
                className="mt-0.5 size-5 shrink-0 accent-brand"
                {...register("status")}
              />
              <span className="flex flex-col">
                <span className="font-medium">
                  {status === "published" ? t("publishNow") : t("draft")}
                </span>
                <span className="text-sm text-muted-foreground">
                  {status === "published" ? t("publishNowHint") : t("draftHint")}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" size="lg" asChild>
            <Link href={`/admin/video?modulo=${defaultModuleId}`}>{t("cancel")}</Link>
          </Button>
          <Button type="submit" size="lg" disabled={saving || verifying}>
            {saving ? t("saving") : t("save")}
          </Button>
        </div>
      </form>

      <section
        aria-labelledby="anteprima-video"
        className="flex flex-col gap-4 rounded-2xl border bg-card p-6"
      >
        <h2 id="anteprima-video" className="text-lg font-semibold">
          {t("previewTitle")}
        </h2>
        <div className="overflow-hidden rounded-xl border bg-background">
          {verified ? (
            // eslint-disable-next-line @next/next/no-img-element -- anteprima pubblica di YouTube
            <img
              src={verified.thumbnailUrl}
              alt={t("thumbnailAlt", { title: title || verified.title })}
              className="aspect-video w-full object-cover"
            />
          ) : (
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-muted p-4 text-center text-sm text-muted-foreground">
              <ImageOff aria-hidden className="size-6" />
              {t("previewPlaceholder")}
            </div>
          )}
          <div className="flex flex-col gap-2 p-4">
            {chosen ? <p className="text-sm text-muted-foreground">{optionLabel(chosen)}</p> : null}
            <div className="flex items-start gap-2">
              <Badge variant="peach">{t("newBadge")}</Badge>
              <p className="text-base font-semibold">{title || verified?.title}</p>
            </div>
            {note.trim() ? (
              <p className="text-sm whitespace-pre-line text-muted-foreground">{note}</p>
            ) : null}
          </div>
        </div>
        <p className="text-sm text-muted-foreground">{t("newBadgeHint")}</p>
      </section>
    </div>
  );
}
