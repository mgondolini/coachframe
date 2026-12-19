"use client";

import { ImagePlus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { AvatarImageError, cropAvatar } from "@/lib/avatar-image";
import { AVATAR_INPUT_TYPES, AVATAR_MAX_BYTES } from "@/lib/constants";

type AvatarPickerProps = {
  /** Immagine attuale, se c'è. */
  currentUrl?: string | null;
  /** Riceve l'immagine ritagliata (quadrata, 512 px), o null se tolta o non valida. */
  onChange: (image: Blob | null) => void;
  error?: string;
  label?: string;
};

const ACCEPT = [...AVATAR_INPUT_TYPES, ".heic", ".heif"].join(",");

/** Scelta della foto del profilo con anteprima del ritaglio quadrato. */
export function AvatarPicker({
  currentUrl,
  onChange,
  error,
  label = "Immagine del profilo",
}: AvatarPickerProps) {
  const inputId = useId();
  const hintId = `${inputId}-suggerimento`;
  const errorId = `${inputId}-errore`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function handleFile(file: File | undefined) {
    setLocalError(null);
    if (!file) return;
    if (file.size > AVATAR_MAX_BYTES) {
      setLocalError("L'immagine supera i 5 MB. Scegline una più leggera.");
      onChange(null);
      return;
    }
    setBusy(true);
    try {
      const cropped = await cropAvatar(file);
      setPreviewUrl(URL.createObjectURL(cropped));
      onChange(cropped);
    } catch (cause) {
      setLocalError(
        cause instanceof AvatarImageError
          ? cause.message
          : "Non siamo riusciti ad aprire l'immagine.",
      );
      onChange(null);
    } finally {
      setBusy(false);
    }
  }

  const shownError = localError ?? error;
  const imageUrl = previewUrl ?? currentUrl ?? null;

  return (
    <div className="flex flex-col gap-2">
      <span id={`${inputId}-etichetta`} className="text-sm font-medium">
        {label}
      </span>
      <div className="flex items-center gap-4">
        <span className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-secondary text-brand">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- anteprima locale (blob:)
            <img
              src={imageUrl}
              alt="Anteprima dell'immagine del profilo"
              className="size-full object-cover"
            />
          ) : (
            <ImagePlus aria-hidden className="size-8" />
          )}
        </span>
        <div className="flex flex-col gap-1">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={ACCEPT}
            className="sr-only"
            aria-labelledby={`${inputId}-etichetta`}
            aria-describedby={[hintId, shownError ? errorId : null].filter(Boolean).join(" ")}
            aria-invalid={shownError ? true : undefined}
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? "Preparazione…" : imageUrl ? "Cambia immagine" : "Scegli un'immagine"}
          </Button>
          <p id={hintId} className="text-sm text-muted-foreground">
            JPG, PNG o HEIC fino a 5 MB. La ritagliamo quadrata.
          </p>
        </div>
      </div>
      {shownError ? (
        <p id={errorId} className="text-sm font-medium text-destructive">
          {shownError}
        </p>
      ) : null}
    </div>
  );
}
