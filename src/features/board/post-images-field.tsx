"use client";

import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useErrorText } from "@/i18n/use-error-text";
import {
  POST_IMAGE_MAX_BYTES,
  POST_IMAGE_TYPES,
  POST_IMAGES_MAX,
  type PostImageType,
} from "@/lib/constants";
import { uploadToSignedUrl } from "@/lib/signed-upload";
import {
  createPostImageUploadAction,
  discardPostImagesAction,
} from "@/server/actions/posts.actions";

/** Foto nel modulo del post: già salvata (fresh false) o caricata adesso. */
export type DraftImage = {
  key: string;
  path: string | null;
  url: string;
  uploading: boolean;
  fresh: boolean;
};

type PostImagesFieldProps = {
  images: DraftImage[];
  onChange: (update: (images: DraftImage[]) => DraftImage[]) => void;
  onError: (message: string | null) => void;
  disabled?: boolean;
  /** Contatore dei caratteri: a destra, sulla stessa riga del pulsante. */
  counter?: ReactNode;
};

function isPostImageType(type: string): type is PostImageType {
  return (POST_IMAGE_TYPES as readonly string[]).includes(type);
}

/** Percorsi delle foto pronte, nell'ordine mostrato. */
export function readyImagePaths(images: DraftImage[]): string[] {
  return images.flatMap((image) => (image.path && !image.uploading ? [image.path] : []));
}

/** Foto caricate adesso e non pubblicate: si tolgono dallo storage. */
export function discardFreshImages(images: DraftImage[]): void {
  const paths = images.flatMap((image) => (image.fresh && image.path ? [image.path] : []));
  if (paths.length) void discardPostImagesAction(paths);
}

/**
 * Foto del post (B-01): fino a 4, JPG, PNG o WebP fino a 10 MB. Si caricano subito nella
 * cartella di chi scrive; il post le prende quando si pubblica.
 */
export function PostImagesField({
  images,
  onChange,
  onError,
  disabled,
  counter,
}: PostImagesFieldProps) {
  const t = useTranslations("board.images");
  // Sotto i 768 px i formati si leggono solo dopo il tocco o sotto le anteprime.
  const [asked, setAsked] = useState(false);
  const showHint = asked || images.length > 0;
  const errorText = useErrorText();
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const free = POST_IMAGES_MAX - images.length;

  async function add(files: File[]) {
    onError(null);
    if (files.length > free) onError(errorText("validation.postImagesTooMany") ?? null);
    for (const file of files.slice(0, Math.max(free, 0))) {
      if (!isPostImageType(file.type)) {
        onError(errorText("board.errors.imageType") ?? null);
        continue;
      }
      if (file.size > POST_IMAGE_MAX_BYTES) {
        onError(errorText("board.errors.imageTooLarge") ?? null);
        continue;
      }
      const key = crypto.randomUUID();
      const url = URL.createObjectURL(file);
      onChange((current) => [...current, { key, path: null, url, uploading: true, fresh: true }]);
      const upload = await createPostImageUploadAction({ type: file.type, size: file.size });
      const uploaded = upload.ok && (await uploadToSignedUrl(upload.data.signedUrl, file));
      if (!upload.ok || !uploaded) {
        onError(errorText(upload.ok ? "board.errors.imageUpload" : upload.error) ?? null);
        onChange((current) => current.filter((image) => image.key !== key));
        URL.revokeObjectURL(url);
        continue;
      }
      onChange((current) =>
        current.map((image) =>
          image.key === key ? { ...image, path: upload.data.path, uploading: false } : image,
        ),
      );
    }
  }

  function remove(image: DraftImage) {
    onError(null);
    if (image.fresh && image.path) void discardPostImagesAction([image.path]);
    if (image.fresh) URL.revokeObjectURL(image.url);
    onChange((current) => current.filter((item) => item.key !== image.key));
  }

  return (
    <div className="flex flex-col gap-2">
      {images.length ? (
        <ul aria-label={t("listLabel")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {images.map((image, index) => (
            <li
              key={image.key}
              className="relative aspect-square overflow-hidden rounded-lg border"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- link firmato e temporaneo dello storage */}
              <img
                src={image.url}
                alt={t("previewAlt", { number: index + 1 })}
                className="size-full object-cover"
              />
              {image.uploading ? (
                <span
                  role="status"
                  className="absolute inset-0 flex items-center justify-center bg-background/70"
                >
                  <LoaderCircle aria-hidden className="size-6 animate-spin" />
                  <span className="sr-only">{t("uploading")}</span>
                </span>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={disabled || image.uploading}
                aria-label={t("remove", { number: index + 1 })}
                onClick={() => remove(image)}
                className="absolute top-1.5 right-1.5 bg-card"
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={disabled || free <= 0}
          aria-describedby={hintId}
          onClick={() => {
            setAsked(true);
            input.current?.click();
          }}
          className="max-md:h-10 max-md:gap-1.5 max-md:px-3 max-md:text-sm"
        >
          <ImagePlus aria-hidden data-icon="inline-start" />
          {t("add")}
        </Button>
        <p
          id={hintId}
          className={cn(
            "text-sm text-muted-foreground max-md:order-last max-md:w-full",
            !showHint && "max-md:sr-only",
          )}
        >
          {t("hint", { max: POST_IMAGES_MAX, mb: POST_IMAGE_MAX_BYTES / (1024 * 1024) })}
        </p>
        {counter ? <div className="ml-auto">{counter}</div> : null}
        <input
          ref={input}
          type="file"
          accept={POST_IMAGE_TYPES.join(",")}
          multiple
          hidden
          aria-label={t("add")}
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            void add(files);
          }}
        />
      </div>
    </div>
  );
}
