"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { FormAlert } from "@/components/form-alert";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { useErrorText } from "@/i18n/use-error-text";
import { POST_MAX_LENGTH, POST_TOPICS_MAX } from "@/lib/constants";
import { keepMentions, type Mention } from "@/lib/mentions";
import { type PostDoc, postDocText } from "@/lib/post-doc";
import { createPostAction } from "@/server/actions/posts.actions";
import { cn } from "@/lib/utils";
import { postSchema } from "@/server/validation/posts.schema";

import { PostEditor } from "./post-editor";
import { type DraftImage, PostImagesField, readyImagePaths } from "./post-images-field";
import { type PickerTopic, TopicPicker } from "./topic-picker";

type ComposerProps = {
  topics: PickerTopic[];
  /** Tema del filtro attivo: già scelto per il post nuovo. */
  defaultTopicId: string | null;
  author: { name: string; avatarUrl: string | null };
  onPosted: () => void;
};

/**
 * Composer in alto nella bacheca (B-01): testo formattato fino a 2.000 caratteri, fino a 4 foto
 * e da 1 a 3 temi.
 */
export function Composer({ topics, defaultTopicId, author, onPosted }: ComposerProps) {
  const t = useTranslations("board.composer");
  const errorText = useErrorText();
  const initialTopics =
    defaultTopicId && topics.some((x) => x.id === defaultTopicId) ? [defaultTopicId] : [];
  const [doc, setDoc] = useState<PostDoc | null>(null);
  // Dopo la pubblicazione l'editor riparte vuoto.
  const [editorKey, setEditorKey] = useState(0);
  const [topicIds, setTopicIds] = useState<string[]>(initialTopics);
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [images, setImages] = useState<DraftImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const body = doc ? postDocText(doc) : "";
  const uploading = images.some((image) => image.uploading);
  const ready = body.length > 0 && topicIds.length > 0 && !uploading;
  // Sotto i 768 px il riquadro parte chiuso: solo il campo. Si apre al tocco e resta aperto
  // finché c'è qualcosa (testo o foto); torna chiuso dopo la pubblicazione.
  const form = useRef<HTMLFormElement>(null);
  const [touched, setTouched] = useState(false);
  const open = touched || body.length > 0 || images.length > 0;

  function closeIfLeft() {
    window.setTimeout(() => {
      // La finestra senza focus (per esempio la scelta delle foto) non chiude il riquadro.
      if (!document.hasFocus() || form.current?.contains(document.activeElement)) return;
      setTouched(false);
    }, 0);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const mentionIds = keepMentions(body, mentions).map((mention) => mention.id);
    const parsed = postSchema.safeParse({
      doc,
      topicIds,
      mentionIds,
      imagePaths: readyImagePaths(images),
    });
    if (!parsed.success) {
      setError(errorText(parsed.error.issues[0]?.message) ?? null);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await createPostAction({
        doc: parsed.data.doc,
        topicIds: parsed.data.topicIds,
        mentionIds: parsed.data.mentionIds,
        imagePaths: parsed.data.imagePaths,
      });
      if (!result.ok) return setError(errorText(result.error) ?? null);
      toast.success(t("published"));
      setDoc(null);
      setEditorKey((key) => key + 1);
      setMentions([]);
      setImages([]);
      setTopicIds(initialTopics);
      setTouched(false);
      onPosted();
    });
  }

  const counter = (
    <p
      id="nuovo-post-contatore"
      className={
        body.length > POST_MAX_LENGTH
          ? "text-sm font-medium text-destructive"
          : "text-sm text-muted-foreground"
      }
    >
      {t("counter", { count: body.length, max: POST_MAX_LENGTH })}
    </p>
  );

  return (
    <form
      ref={form}
      onSubmit={submit}
      onFocus={() => setTouched(true)}
      onBlur={closeIfLeft}
      noValidate
      aria-labelledby="composer-titolo"
      className="flex flex-col gap-3 rounded-[20px] border bg-card p-4"
    >
      <h2 id="composer-titolo" className="sr-only">
        {t("title")}
      </h2>
      <div className="flex gap-3">
        {/* Sotto i 768 px niente avatar: editor, foto e temi partono dallo stesso bordo. */}
        <UserAvatar
          name={author.name}
          imageUrl={author.avatarUrl}
          className="size-11 shrink-0 max-md:hidden"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3 md:gap-2">
          <PostEditor
            key={editorKey}
            id="nuovo-post"
            label={t("label")}
            placeholder={t("placeholder")}
            describedBy="nuovo-post-contatore"
            initialDoc={null}
            onChange={(next) => {
              setDoc(next);
              setMentions((current) => keepMentions(postDocText(next), current));
            }}
            mentions={mentions}
            onMention={(mention) => setMentions((current) => [...current, mention])}
            invalid={body.length > POST_MAX_LENGTH}
            disabled={pending}
            collapsed={!open}
          />
          <div className={cn(!open && "max-md:hidden")}>
            <PostImagesField
              images={images}
              onChange={setImages}
              onError={setError}
              disabled={pending}
              counter={counter}
            />
          </div>
        </div>
      </div>
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      <div
        className={cn(
          "flex flex-wrap items-center gap-3 max-md:gap-y-2 md:pl-14",
          !open && "max-md:hidden",
        )}
      >
        <div className="min-w-0 basis-full max-md:order-2 max-md:flex-[999_1_12rem] max-md:basis-auto">
          <TopicPicker
            topics={topics}
            value={topicIds}
            onChange={setTopicIds}
            legend={t("topicsLegend", { max: POST_TOPICS_MAX })}
            describedBy="nuovo-post-temi-nota"
            disabled={pending}
            scroll
          />
        </div>
        <p
          id="nuovo-post-temi-nota"
          className="flex-1 text-sm text-muted-foreground max-md:order-1 max-md:basis-full max-md:text-xs"
        >
          {t("topicsHint", { max: POST_TOPICS_MAX })}
        </p>
        <Button
          type="submit"
          disabled={pending || !ready}
          className="px-6 max-md:order-3 max-md:flex-[1_0_auto]"
        >
          {pending ? t("publishing") : t("publish")}
        </Button>
      </div>
    </form>
  );
}
