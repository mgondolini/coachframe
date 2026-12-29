"use client";

import { ImagePlus, SendHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type FormEvent,
  type KeyboardEvent,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";

import { Button } from "@/components/ui/button";
import { CONTROL_MIN_HEIGHT, CONTROL_RADIUS } from "@/components/ui/control";
import { useErrorText } from "@/i18n/use-error-text";
import { uploadToSignedUrl } from "@/lib/signed-upload";
import { cn } from "@/lib/utils";
import {
  CHAT_ATTACHMENT_TYPES,
  CHAT_TYPING_THROTTLE_MS,
  MESSAGE_MAX_LENGTH,
} from "@/lib/constants";
import { prepareAttachmentAction, sendMessageAction } from "@/server/actions/chat.actions";
import type { ChatMessage } from "@/server/services/chat.service";
import { attachmentRequestSchema } from "@/server/validation/chat.schema";

type MessageComposerProps = {
  conversationId: string;
  /** Messaggio già scritto, es. da "Chiedi come sbloccarlo". */
  initialDraft?: string;
  onSent: (message: ChatMessage) => void;
  /** Mentre si scrive, al massimo ogni due secondi: "sta scrivendo" (C-04). */
  onTyping?: () => void;
};

/**
 * Scrittura di un messaggio (C-03): testo fino a 2.000 caratteri, Invio per inviare, Maiusc+Invio
 * per andare a capo, e un allegato facoltativo (immagine o PDF fino a 10 MB).
 */
export function MessageComposer({
  conversationId,
  initialDraft,
  onSent,
  onTyping,
}: MessageComposerProps) {
  const t = useTranslations("chat.composer");
  // Il suggerimento su Invio solo da 768 px in su; sotto, il segnaposto corto.
  const desktop = useIsDesktop();
  const errorText = useErrorText();
  const [body, setBody] = useState(initialDraft ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const lastTyping = useRef(0);
  const errorId = `messaggio-errore-${conversationId}`;

  function chooseFile(chosen: File | undefined) {
    if (fileInput.current) fileInput.current.value = "";
    if (!chosen) return;
    const check = attachmentRequestSchema.safeParse({
      conversationId,
      name: chosen.name,
      type: chosen.type,
      size: chosen.size,
    });
    if (!check.success) {
      const issue = check.error.issues.find((item) => item.path[0] === "size");
      setError(
        errorText(issue ? "validation.attachmentTooLarge" : "validation.attachmentType") ?? null,
      );
      return;
    }
    setError(null);
    setFile(chosen);
  }

  function send() {
    const text = body.trim();
    if (pending || (!text && !file)) return;
    setError(null);
    startTransition(async () => {
      let attachment: { path: string; name: string } | null = null;
      if (file) {
        const upload = await prepareAttachmentAction({
          conversationId,
          name: file.name,
          type: file.type,
          size: file.size,
        });
        if (!upload.ok) return setError(errorText(upload.error) ?? null);
        if (!(await uploadToSignedUrl(upload.data.signedUrl, file))) {
          return setError(errorText("chat.errors.attachmentFailed") ?? null);
        }
        attachment = { path: upload.data.path, name: file.name };
      }
      const result = await sendMessageAction({ conversationId, body: text, attachment });
      if (!result.ok) return setError(errorText(result.error) ?? null);
      setBody("");
      setFile(null);
      onSent(result.data);
      textarea.current?.focus();
    });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    send();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      // Sotto i 768 px fisso in fondo alla conversazione: 8 px ai lati e lo spazio per la safe area.
      className="flex flex-col gap-2 border-t bg-card px-3 py-3 max-md:shrink-0 max-md:px-2 max-md:pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:px-4"
    >
      {file ? (
        <div className="flex items-center gap-2 self-start rounded-full bg-secondary py-1 pr-1 pl-3 text-sm">
          <span className="max-w-60 truncate">{file.name}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full"
            aria-label={t("removeAttachment", { name: file.name })}
            onClick={() => setFile(null)}
            disabled={pending}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex items-end gap-2">
        <input
          ref={fileInput}
          type="file"
          accept={CHAT_ATTACHMENT_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => chooseFile(event.target.files?.[0])}
        />
        <Button
          type="button"
          variant="secondary"
          size="icon"
          className="shrink-0 max-md:size-11"
          aria-label={t("attach")}
          onClick={() => fileInput.current?.click()}
          disabled={pending}
        >
          <ImagePlus aria-hidden className="size-5" />
        </Button>
        <label className="flex min-w-0 flex-1">
          <span className="sr-only">{t("label")}</span>
          <textarea
            ref={textarea}
            value={body}
            onChange={(event) => {
              setBody(event.target.value);
              const now = Date.now();
              if (onTyping && now - lastTyping.current > CHAT_TYPING_THROTTLE_MS) {
                lastTyping.current = now;
                onTyping();
              }
            }}
            onKeyDown={onKeyDown}
            rows={1}
            maxLength={MESSAGE_MAX_LENGTH}
            placeholder={desktop ? t("placeholder") : t("placeholderShort")}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            autoFocus={Boolean(initialDraft)}
            className={cn(
              CONTROL_MIN_HEIGHT.default,
              CONTROL_RADIUS,
              // Cresce con il testo fino a 4 righe (5 sotto i 768 px), poi scorre: i pulsanti
              // restano quadrati.
              "field-sizing-content max-h-[calc(4lh+1.25rem+2px)] w-full resize-none overflow-y-auto border border-input bg-card px-4 py-2.5 text-base leading-6 outline-none placeholder:truncate placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50 max-md:max-h-[calc(5lh+20px)] max-md:min-h-11 max-md:py-[9px]",
            )}
          />
        </label>
        <Button
          type="submit"
          size="icon"
          className="shrink-0 max-md:size-11"
          disabled={pending || (!body.trim() && !file)}
        >
          <SendHorizontal aria-hidden className="size-5" />
          <span className="sr-only">{pending ? t("sending") : t("send")}</span>
        </Button>
      </div>
    </form>
  );
}

const DESKTOP = "(min-width: 768px)";

/** Vero da 768 px in su; sul server vale il desktop, dove l'app si usa di più. */
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(DESKTOP);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => true,
  );
}
