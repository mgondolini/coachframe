"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { JSONContent } from "@tiptap/react";
import { CircleAlert, CircleCheck, Info, Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { FormAlert } from "@/components/form-alert";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useErrorText } from "@/i18n/use-error-text";
import { VIDEO_TITLE_MAX_LENGTH, type VideoStatus } from "@/lib/constants";
import type { ModuleOption } from "@/lib/modules";
import { youtubeWatchUrl } from "@/lib/youtube";
import {
  createVideoAction,
  deleteVideoAction,
  moduleAudienceCountAction,
  updateVideoAction,
  verifyYoutubeLinkAction,
} from "@/server/actions/videos.actions";
import type { AdminVideo, YouTubeVideo } from "@/server/services/videos.service";
import { type VideoInput, type VideoOutput, videoSchema } from "@/server/validation/videos.schema";

import { RichTextEditor } from "./rich-text-editor";

/** Attesa dopo l'ultima modifica del link prima della verifica. */
const VERIFY_DELAY_MS = 400;

const SELECT_CLASSES =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm";

type Check =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "ok"; video: YouTubeVideo }
  | { state: "error"; code: string };

type Action = "draft" | "publish" | "save" | "delete";

type VideoDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modules: ModuleOption[];
  /** Modulo aperto nella pagina: preselezionato per un nuovo video. */
  defaultModuleId: string;
  /** Video da modificare; senza, la modale aggiunge un video. */
  video?: AdminVideo;
};

function initialValues(video: AdminVideo | undefined, defaultModuleId: string): VideoInput {
  return {
    youtubeId: video?.youtubeId ?? "",
    title: video?.title ?? "",
    moduleId: video?.moduleId ?? defaultModuleId,
    note: video?.note ?? null,
    status: video?.status ?? "published",
    notifyClients: false,
    isWelcome: video?.isWelcome ?? false,
  };
}

/**
 * "Aggiungi video" e "Modifica video" (A-10): stesso contenuto, scorrevole, con i pulsanti
 * sempre visibili in basso. Il link si verifica da solo mentre si incolla.
 * Ogni apertura rimonta il contenuto, così riparte dai dati del video (o vuoto).
 */
export function VideoDialog(props: VideoDialogProps) {
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(props.open);
  if (props.open !== wasOpen) {
    setWasOpen(props.open);
    if (props.open) setSession((value) => value + 1);
  }
  return <VideoDialogSession key={`${session}-${props.video?.id ?? "nuovo"}`} {...props} />;
}

function VideoDialogSession({
  open,
  onOpenChange,
  modules,
  defaultModuleId,
  video,
}: VideoDialogProps) {
  const t = useTranslations("videos.dialog");
  const errorText = useErrorText();
  const router = useRouter();
  const editing = !!video;
  const initialUrl = video ? youtubeWatchUrl(video.youtubeId) : "";
  // Dati già salvati: in modifica non serve chiedere di nuovo a YouTube finché il link non cambia.
  // Un video salvato prima dei dati di YouTube si verifica appena si apre.
  const stored: Check =
    video && video.youtubeTitle
      ? {
          state: "ok",
          video: {
            youtubeId: video.youtubeId,
            title: video.youtubeTitle,
            channel: video.youtubeChannel,
            thumbnailUrl: video.thumbnailUrl,
          },
        }
      : video
        ? { state: "checking" }
        : { state: "idle" };

  const [url, setUrl] = useState(initialUrl);
  const [check, setCheck] = useState<Check>(stored);
  // Il titolo segue YouTube finché la coach non lo cambia: vuoto o uguale all'ultimo preso da lì.
  const youtubeTitle = useRef(video?.youtubeTitle.slice(0, VIDEO_TITLE_MAX_LENGTH) ?? "");
  const request = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"close" | "delete" | null>(null);
  const [running, setRunning] = useState<Action | null>(null);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const alertRef = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    control,
    formState: { errors, isDirty },
  } = useForm<VideoInput, unknown, VideoOutput>({
    resolver: zodResolver(videoSchema),
    defaultValues: initialValues(video, defaultModuleId),
  });

  // "Avvisa i clienti": quanti clienti vedono il modulo scelto (A-10, punto 9).
  const moduleId = useWatch({ control, name: "moduleId" });
  const [audience, setAudience] = useState<{ moduleId: string; count: number } | null>(null);
  useEffect(() => {
    let active = true;
    void moduleAudienceCountAction(moduleId).then((result) => {
      if (active && result.ok) setAudience({ moduleId, count: result.data });
    });
    return () => {
      active = false;
    };
  }, [moduleId]);
  const audienceCount = audience?.moduleId === moduleId ? audience.count : null;

  /** Chiede a YouTube; lo stato "checking" lo imposta chi chiama. */
  function verify(value: string) {
    const id = ++request.current;
    void verifyYoutubeLinkAction(value).then((result) => {
      // Arriva una risposta vecchia: il link è già cambiato.
      if (id !== request.current) return;
      if (!result.ok) {
        setCheck({ state: "error", code: result.error });
        setValue("youtubeId", "");
        return;
      }
      setCheck({ state: "ok", video: result.data });
      setValue("youtubeId", result.data.youtubeId, { shouldDirty: true, shouldValidate: true });
      const current = getValues("title");
      const fromYoutube = result.data.title.slice(0, VIDEO_TITLE_MAX_LENGTH);
      if (!current.trim() || current === youtubeTitle.current) {
        setValue("title", fromYoutube, { shouldDirty: true, shouldValidate: true });
      }
      youtubeTitle.current = fromYoutube;
    });
  }

  useEffect(() => {
    const pendingTimer = timer;
    const requests = request;
    if (stored.state === "checking") verify(initialUrl);
    return () => {
      // Chiusa la modale, le risposte in arrivo non servono più.
      clearTimeout(pendingTimer.current);
      requests.current++;
    };
    // Solo al montaggio: ogni apertura è un montaggio nuovo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Verifica mentre si incolla: 400 ms dopo l'ultima modifica, senza pulsante.
  function changeUrl(value: string) {
    setUrl(value);
    clearTimeout(timer.current);
    request.current++;
    if (value === initialUrl && stored.state === "ok") {
      // Di nuovo il link salvato: torna lo stato iniziale, senza chiamare YouTube.
      setCheck(stored);
      setValue("youtubeId", stored.video.youtubeId);
      return;
    }
    setValue("youtubeId", "");
    if (!value.trim()) {
      setCheck({ state: "idle" });
      return;
    }
    setCheck({ state: "checking" });
    timer.current = setTimeout(() => verify(value), VERIFY_DELAY_MS);
  }

  const verified = check.state === "ok";
  const saving = pending || running !== null;
  const dirty = isDirty || url !== initialUrl;

  function close() {
    setConfirm(null);
    onOpenChange(false);
  }

  function handleOpenChange(next: boolean) {
    if (next) return onOpenChange(true);
    if (saving) return;
    if (dirty) return setConfirm("close");
    close();
  }

  function showServerError(code: string) {
    setServerError(errorText(code) ?? null);
    requestAnimationFrame(() => alertRef.current?.focus());
  }

  function submit(action: Exclude<Action, "delete">) {
    const status: VideoStatus =
      action === "draft"
        ? "draft"
        : action === "publish"
          ? "published"
          : (video?.status ?? "published");
    setValue("status", status);
    return handleSubmit((values) => {
      if (busy.current) return;
      busy.current = true;
      setServerError(null);
      setRunning(action);
      startTransition(async () => {
        try {
          const payload = { ...values, status };
          const result = video
            ? await updateVideoAction({ ...payload, videoId: video.id })
            : await createVideoAction(payload);
          if (!result.ok) return showServerError(result.error);
          toast.success(
            action === "save"
              ? t("toast.saved", { title: values.title })
              : action === "draft"
                ? t("toast.draft", { title: values.title })
                : t("toast.published", { title: values.title }),
          );
          router.refresh();
          close();
        } finally {
          busy.current = false;
          setRunning(null);
        }
      });
    })();
  }

  function remove() {
    if (!video || busy.current) return;
    busy.current = true;
    setRunning("delete");
    startTransition(async () => {
      try {
        const result = await deleteVideoAction(video.id);
        if (!result.ok) {
          setConfirm(null);
          return showServerError(result.error);
        }
        toast.success(t("toast.deleted", { title: video.title }));
        router.refresh();
        close();
      } finally {
        busy.current = false;
        setRunning(null);
      }
    });
  }

  const optionLabel = (option: ModuleOption) =>
    option.parentTitle
      ? t("moduleOption", { parent: option.parentTitle, title: option.title })
      : option.title;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-5 pr-12">
          <DialogTitle className="text-lg">{editing ? t("editTitle") : t("addTitle")}</DialogTitle>
          <DialogDescription className="text-base">
            {editing ? t("editDescription") : t("addDescription")}
          </DialogDescription>
        </DialogHeader>

        <form
          id="video-form"
          noValidate
          onSubmit={(event) => {
            // Invio in un campo non salva: si sceglie sempre il pulsante.
            event.preventDefault();
          }}
          className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5"
        >
          {serverError ? (
            <div ref={alertRef} tabIndex={-1} className="outline-none">
              <FormAlert tone="error">{serverError}</FormAlert>
            </div>
          ) : null}

          <fieldset disabled={saving} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="video-url">{t("url")}</Label>
              <Input
                id="video-url"
                type="url"
                inputMode="url"
                autoComplete="off"
                autoFocus={!editing}
                value={url}
                placeholder={t("urlPlaceholder")}
                onChange={(event) => changeUrl(event.target.value)}
                aria-invalid={check.state === "error" ? true : undefined}
                aria-describedby="video-url-stato video-url-formati"
              />
              <p
                id="video-url-stato"
                role="status"
                className={
                  check.state === "error"
                    ? "flex items-center gap-2 text-sm font-medium text-destructive"
                    : "flex items-center gap-2 text-sm text-muted-foreground"
                }
              >
                {check.state === "checking" ? (
                  <>
                    <Loader2 aria-hidden className="size-4 animate-spin" />
                    {t("checking")}
                  </>
                ) : check.state === "ok" ? (
                  <>
                    <CircleCheck aria-hidden className="size-4 text-brand" />
                    <span className="text-foreground">{t("found")}</span>
                  </>
                ) : check.state === "error" ? (
                  <>
                    <CircleAlert aria-hidden className="size-4" />
                    {errorText(check.code)}
                  </>
                ) : null}
              </p>
              <div
                id="video-url-formati"
                className="flex gap-2 rounded-xl bg-secondary p-3 text-sm text-foreground"
              >
                <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />
                <p>{t("formats")}</p>
              </div>
            </div>

            {check.state === "ok" ? (
              <section
                aria-labelledby="anteprima-youtube"
                className="flex items-center gap-3 rounded-xl border bg-background p-3"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- anteprima pubblica di YouTube */}
                <img
                  src={check.video.thumbnailUrl}
                  alt=""
                  width={128}
                  height={72}
                  className="h-[72px] w-32 shrink-0 rounded-lg bg-muted object-cover"
                />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <h3 id="anteprima-youtube" className="text-sm text-muted-foreground">
                    {t("preview")}
                  </h3>
                  <p className="font-medium text-foreground">{check.video.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {check.video.channel
                      ? t("channel", { channel: check.video.channel })
                      : t("channelUnknown")}
                  </p>
                </div>
              </section>
            ) : null}

            <FormField
              id="video-title"
              label={t("titleLabel")}
              autoComplete="off"
              maxLength={VIDEO_TITLE_MAX_LENGTH}
              hint={t("titleHint")}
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

            <div className="flex items-start gap-3">
              <input
                id="video-notify"
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-brand"
                aria-describedby="video-notify-nota"
                {...register("notifyClients")}
              />
              <div className="flex flex-col gap-1">
                <Label htmlFor="video-notify" className="min-h-6">
                  {t("notify")}
                </Label>
                <p id="video-notify-nota" className="text-sm text-muted-foreground">
                  {audienceCount === null
                    ? t("notifyHintPending")
                    : t("notifyHint", { count: audienceCount })}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <input
                id="video-welcome"
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-brand"
                aria-describedby="video-welcome-nota"
                {...register("isWelcome")}
              />
              <div className="flex flex-col gap-1">
                <Label htmlFor="video-welcome" className="min-h-6">
                  {t("welcome")}
                </Label>
                <p id="video-welcome-nota" className="text-sm text-muted-foreground">
                  {t("welcomeHint")}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span id="video-note-label" className="text-sm font-medium">
                {t("note")}
              </span>
              <Controller
                control={control}
                name="note"
                render={({ field, fieldState }) => (
                  <RichTextEditor
                    labelId="video-note-label"
                    describedBy="video-note-aiuto"
                    value={(field.value as JSONContent | null) ?? null}
                    onChange={field.onChange}
                    invalid={!!fieldState.error}
                  />
                )}
              />
              <p
                id="video-note-aiuto"
                className={
                  errors.note?.message
                    ? "text-sm font-medium text-destructive"
                    : "text-sm text-muted-foreground"
                }
              >
                {errors.note?.message ? errorText(errors.note.message) : t("noteHint")}
              </p>
            </div>
          </fieldset>
        </form>

        <DialogFooter className="m-0 flex-wrap gap-2 rounded-b-[inherit] border-t p-4 sm:justify-between">
          {editing ? (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className="text-destructive sm:mr-auto"
              disabled={saving}
              onClick={() => setConfirm("delete")}
            >
              <Trash2 aria-hidden data-icon="inline-start" />
              {t("delete")}
            </Button>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2 sm:ml-auto">
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={saving}
              onClick={() => handleOpenChange(false)}
            >
              {t("cancel")}
            </Button>
            {editing ? (
              <>
                {video.status === "draft" ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={!verified || saving}
                    onClick={() => submit("publish")}
                  >
                    <Spinner show={running === "publish"} />
                    {t("publish")}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="lg"
                  disabled={!verified || saving}
                  onClick={() => submit("save")}
                >
                  <Spinner show={running === "save"} />
                  {running === "save" ? t("saving") : t("save")}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={!verified || saving}
                  onClick={() => submit("draft")}
                >
                  <Spinner show={running === "draft"} />
                  {t("saveDraft")}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  disabled={!verified || saving}
                  onClick={() => submit("publish")}
                >
                  <Spinner show={running === "publish"} />
                  {running === "publish" ? t("publishing") : t("publish")}
                </Button>
              </>
            )}
          </div>
        </DialogFooter>
      </DialogContent>

      {/* Conferme sopra la modale: Esc torna al modulo. */}
      <Dialog open={confirm !== null} onOpenChange={(next) => !next && setConfirm(null)}>
        <DialogContent className="sm:max-w-md" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="text-lg">
              {confirm === "delete" ? t("deleteTitle") : t("discardTitle")}
            </DialogTitle>
            <DialogDescription className="text-base">
              {confirm === "delete"
                ? t("deleteDescription", { title: video?.title ?? "" })
                : t("discardDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="lg"
              autoFocus
              disabled={running === "delete"}
              onClick={() => setConfirm(null)}
            >
              {confirm === "delete" ? t("keep") : t("keepEditing")}
            </Button>
            {confirm === "delete" ? (
              <Button
                type="button"
                variant="destructive"
                size="lg"
                disabled={running === "delete"}
                onClick={remove}
              >
                <Spinner show={running === "delete"} />
                {t("deleteConfirm")}
              </Button>
            ) : (
              <Button type="button" variant="destructive" size="lg" onClick={close}>
                {t("discard")}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}

function Spinner({ show }: { show: boolean }) {
  return show ? <Loader2 aria-hidden data-icon="inline-start" className="animate-spin" /> : null;
}
