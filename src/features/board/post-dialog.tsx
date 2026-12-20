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
import { setPostTopicsAction, updatePostAction } from "@/server/actions/posts.actions";
import { postSchema, postTopicsSchema } from "@/server/validation/posts.schema";

import { MentionTextarea } from "./mention-textarea";
import { type PickerTopic, TopicPicker } from "./topic-picker";

type PostDialogProps = {
  /** edit: l'autore cambia testo e temi. topics: lo staff corregge solo i temi (B-06). */
  mode: "edit" | "topics";
  post: { id: string; body: string; topicIds: string[]; mentions: Mention[] };
  topics: PickerTopic[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (values: { body: string; topicIds: string[]; mentions: Mention[] }) => void;
};

export function PostDialog({ mode, post, topics, open, onOpenChange, onSaved }: PostDialogProps) {
  const t = useTranslations("board.dialog");
  const tc = useTranslations("common.actions");
  const errorText = useErrorText();
  const [body, setBody] = useState(post.body);
  const [topicIds, setTopicIds] = useState(post.topicIds);
  const [mentions, setMentions] = useState(post.mentions);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const idPrefix = `post-${post.id}`;

  function save(event: React.FormEvent) {
    event.preventDefault();
    const kept = mode === "edit" ? keepMentions(body, mentions) : post.mentions;
    const mentionIds = kept.map((mention) => mention.id);
    const parsed =
      mode === "edit"
        ? postSchema.safeParse({ body, topicIds, mentionIds })
        : postTopicsSchema.safeParse({ postId: post.id, topicIds });
    if (!parsed.success) {
      setError(errorText(parsed.error.issues[0]?.message) ?? null);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result =
        mode === "edit"
          ? await updatePostAction({ postId: post.id, body, topicIds, mentionIds })
          : await setPostTopicsAction({ postId: post.id, topicIds });
      if (!result.ok) return setError(errorText(result.error) ?? null);
      toast.success(mode === "edit" ? t("saved") : t("topicsSaved"));
      onSaved({ body: mode === "edit" ? body.trim() : post.body, topicIds, mentions: kept });
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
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
              <Label htmlFor={`${idPrefix}-testo`}>{t("body")}</Label>
              <MentionTextarea
                id={`${idPrefix}-testo`}
                value={body}
                onValueChange={setBody}
                mentions={mentions}
                onMentionsChange={setMentions}
                rows={6}
                maxLength={POST_MAX_LENGTH}
                aria-describedby={`${idPrefix}-contatore`}
                className="text-base"
              />
              <p id={`${idPrefix}-contatore`} className="self-end text-sm text-muted-foreground">
                {t("counter", { count: body.length, max: POST_MAX_LENGTH })}
              </p>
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
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? tc("saving") : tc("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
