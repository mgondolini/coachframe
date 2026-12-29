"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormAlert } from "@/components/form-alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useErrorText } from "@/i18n/use-error-text";
import { POST_MAX_LENGTH, POST_TOPICS_MAX } from "@/lib/constants";
import { keepMentions, type Mention } from "@/lib/mentions";
import { type PostDoc, postDocText, textToPostDoc } from "@/lib/post-doc";
import { setPostTopicsAction, updatePostAction } from "@/server/actions/posts.actions";
import type { FeedPost, PostImage } from "@/server/services/posts.service";
import { postSchema, postTopicsSchema } from "@/server/validation/posts.schema";

import { PostEditor } from "./post-editor";
import {
  type DraftImage,
  discardFreshImages,
  PostImagesField,
  readyImagePaths,
} from "./post-images-field";
import { type PickerTopic, TopicPicker } from "./topic-picker";

type PostDialogProps = {
  /** edit: l'autore cambia testo e temi. topics: lo staff corregge solo i temi (B-06). */
  mode: "edit" | "topics";
  post: {
    id: string;
    body: string;
    doc: PostDoc | null;
    images: PostImage[];
    topicIds: string[];
    mentions: Mention[];
  };
  topics: PickerTopic[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Dopo la modifica arriva il post aggiornato; per i soli temi, i temi scelti. */
  onSaved: (saved: { post: FeedPost | null; topicIds: string[] }) => void;
};

export function PostDialog({ mode, post, topics, open, onOpenChange, onSaved }: PostDialogProps) {
  const t = useTranslations("board.dialog");
  const tc = useTranslations("common.actions");
  const errorText = useErrorText();
  const [initialDoc] = useState<PostDoc>(() => post.doc ?? textToPostDoc(post.body));
  const [doc, setDoc] = useState<PostDoc>(initialDoc);
  const [topicIds, setTopicIds] = useState(post.topicIds);
  const [mentions, setMentions] = useState(post.mentions);
  const [images, setImages] = useState<DraftImage[]>(() =>
    post.images.map((image) => ({
      key: image.path,
      path: image.path,
      url: image.url,
      uploading: false,
      fresh: false,
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const idPrefix = `post-${post.id}`;
  const body = postDocText(doc);
  const uploading = images.some((image) => image.uploading);

  function close(next: boolean) {
    if (pending || next) return;
    discardFreshImages(images);
    onOpenChange(false);
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    const kept = mode === "edit" ? keepMentions(body, mentions) : post.mentions;
    const mentionIds = kept.map((mention) => mention.id);
    const imagePaths = readyImagePaths(images);
    const parsed =
      mode === "edit"
        ? postSchema.safeParse({ doc, topicIds, mentionIds, imagePaths })
        : postTopicsSchema.safeParse({ postId: post.id, topicIds });
    if (!parsed.success) {
      setError(errorText(parsed.error.issues[0]?.message) ?? null);
      return;
    }
    setError(null);
    startTransition(async () => {
      if (mode === "edit") {
        const result = await updatePostAction({
          postId: post.id,
          doc,
          topicIds,
          mentionIds,
          imagePaths,
        });
        if (!result.ok) return setError(errorText(result.error) ?? null);
        toast.success(t("saved"));
        onSaved({ post: result.data, topicIds });
      } else {
        const result = await setPostTopicsAction({ postId: post.id, topicIds });
        if (!result.ok) return setError(errorText(result.error) ?? null);
        toast.success(t("topicsSaved"));
        onSaved({ post: null, topicIds });
      }
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <form onSubmit={save} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle className="text-lg">
              {mode === "edit" ? t("editTitle") : t("topicsTitle")}
            </DialogTitle>
            <DialogDescription className="text-base">
              {mode === "edit" ? t("editDescription") : t("topicsDescription")}
            </DialogDescription>
          </DialogHeader>
          {error ? <FormAlert tone="error">{error}</FormAlert> : null}
          {mode === "edit" ? (
            <div className="flex flex-col gap-2">
              <Label id={`${idPrefix}-etichetta`} htmlFor={`${idPrefix}-testo`}>
                {t("body")}
              </Label>
              <PostEditor
                id={`${idPrefix}-testo`}
                label={t("body")}
                describedBy={`${idPrefix}-contatore`}
                initialDoc={initialDoc}
                onChange={(next) => {
                  setDoc(next);
                  setMentions((current) => keepMentions(postDocText(next), current));
                }}
                mentions={mentions}
                onMention={(mention) => setMentions((current) => [...current, mention])}
                invalid={body.length > POST_MAX_LENGTH}
                disabled={pending}
                className="min-h-36"
              />
              <p
                id={`${idPrefix}-contatore`}
                className={
                  body.length > POST_MAX_LENGTH
                    ? "self-end text-sm font-medium text-destructive"
                    : "self-end text-sm text-muted-foreground"
                }
              >
                {t("counter", { count: body.length, max: POST_MAX_LENGTH })}
              </p>
              <PostImagesField
                images={images}
                onChange={setImages}
                onError={setError}
                disabled={pending}
              />
            </div>
          ) : null}
          <TopicPicker
            topics={topics}
            value={topicIds}
            onChange={setTopicIds}
            legend={t("topicsLegend", { max: POST_TOPICS_MAX })}
            showLegend
            disabled={pending}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="lg" disabled={pending}>
                {tc("cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" size="lg" disabled={pending || uploading}>
              {pending ? tc("saving") : tc("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
