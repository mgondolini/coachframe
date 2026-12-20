"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { FormAlert } from "@/components/form-alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { UserAvatar } from "@/components/user-avatar";
import { useErrorText } from "@/i18n/use-error-text";
import { POST_MAX_LENGTH, POST_TOPICS_MAX } from "@/lib/constants";
import { keepMentions, type Mention } from "@/lib/mentions";
import { createPostAction } from "@/server/actions/posts.actions";
import { postSchema } from "@/server/validation/posts.schema";

import { MentionTextarea } from "./mention-textarea";
import { type PickerTopic, TopicPicker } from "./topic-picker";

type ComposerProps = {
  topics: PickerTopic[];
  /** Tema del filtro attivo: già scelto per il post nuovo. */
  defaultTopicId: string | null;
  author: { name: string; avatarUrl: string | null };
  onPosted: () => void;
};

/** Composer in alto nella bacheca (B-01): testo fino a 2.000 caratteri e da 1 a 3 temi. */
export function Composer({ topics, defaultTopicId, author, onPosted }: ComposerProps) {
  const t = useTranslations("board.composer");
  const errorText = useErrorText();
  const initialTopics =
    defaultTopicId && topics.some((x) => x.id === defaultTopicId) ? [defaultTopicId] : [];
  const [body, setBody] = useState("");
  const [topicIds, setTopicIds] = useState<string[]>(initialTopics);
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ready = body.trim().length > 0 && topicIds.length > 0;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const mentionIds = keepMentions(body, mentions).map((mention) => mention.id);
    const parsed = postSchema.safeParse({ body, topicIds, mentionIds });
    if (!parsed.success) {
      setError(errorText(parsed.error.issues[0]?.message) ?? null);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await createPostAction(parsed.data);
      if (!result.ok) return setError(errorText(result.error) ?? null);
      toast.success(t("published"));
      setBody("");
      setMentions([]);
      setTopicIds(initialTopics);
      onPosted();
    });
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-labelledby="composer-titolo"
      className="flex flex-col gap-3 rounded-[20px] border bg-card p-4"
    >
      <h2 id="composer-titolo" className="sr-only">
        {t("title")}
      </h2>
      <div className="flex gap-3">
        <UserAvatar name={author.name} imageUrl={author.avatarUrl} className="size-11 shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Label htmlFor="nuovo-post" className="sr-only">
            {t("label")}
          </Label>
          <MentionTextarea
            id="nuovo-post"
            value={body}
            onValueChange={setBody}
            mentions={mentions}
            onMentionsChange={setMentions}
            placeholder={t("placeholder")}
            rows={3}
            maxLength={POST_MAX_LENGTH}
            aria-describedby="nuovo-post-contatore"
            className="min-h-24 text-base"
          />
          <p id="nuovo-post-contatore" className="self-end text-sm text-muted-foreground">
            {t("counter", { count: body.length, max: POST_MAX_LENGTH })}
          </p>
        </div>
      </div>
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      <div className="flex flex-col gap-3 sm:pl-14">
        <TopicPicker
          topics={topics}
          value={topicIds}
          onChange={setTopicIds}
          legend={t("topicsLegend", { max: POST_TOPICS_MAX })}
          describedBy="nuovo-post-temi-nota"
          disabled={pending}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p id="nuovo-post-temi-nota" className="text-sm text-muted-foreground">
            {t("topicsHint", { max: POST_TOPICS_MAX })}
          </p>
          <Button type="submit" disabled={pending || !ready} className="min-h-11 px-6">
            {pending ? t("publishing") : t("publish")}
          </Button>
        </div>
      </div>
    </form>
  );
}
