"use client";

import { EyeOff, MessageCircle, Pencil, SendHorizontal, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";

import { ConfirmButton } from "@/components/confirm-button";
import { FormAlert } from "@/components/form-alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useServerAction } from "@/components/use-server-action";
import { UserAvatar } from "@/components/user-avatar";
import { useErrorText } from "@/i18n/use-error-text";
import { COMMENT_MAX_LENGTH } from "@/lib/constants";
import { keepMentions, type Mention } from "@/lib/mentions";
import { cn } from "@/lib/utils";
import {
  createCommentAction,
  deleteCommentAction,
  loadCommentsAction,
  updateCommentAction,
} from "@/server/actions/posts.actions";
import type { FeedComment, FeedPost } from "@/server/services/posts.service";
import { commentSchema, updateCommentSchema } from "@/server/validation/posts.schema";

import { LikeButton, useLike } from "./like-button";
import { MentionTextarea } from "./mention-textarea";
import { PostBody } from "./post-body";
import { PostTime } from "./post-time";

export type Viewer = { name: string; avatarUrl: string | null };

type PostInteractionsProps = {
  post: FeedPost;
  /** Commenti arrivati in tempo reale per questo post. */
  incoming: FeedComment[];
  canPost: boolean;
  isStaff: boolean;
  viewer: Viewer;
  /** Pagina del post: i commenti ci sono già tutti. */
  allLoaded?: boolean;
  /** Commento da mettere in evidenza (link di una notifica). */
  highlightId?: string | null;
};

function uniqueById(items: FeedComment[]): FeedComment[] {
  const seen = new Set<string>();
  return items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
}

/**
 * Sotto ogni post (B-04): contatori, "Mi piace", "Commenta" e i commenti, con una risposta di
 * un livello. Nell'elenco si vedono gli ultimi commenti; "Mostra tutti" carica gli altri.
 */
export function PostInteractions({
  post,
  incoming,
  canPost,
  isStaff,
  viewer,
  allLoaded = false,
  highlightId = null,
}: PostInteractionsProps) {
  const t = useTranslations("board.comments");
  const tl = useTranslations("board.likes");
  const tc = useTranslations("common");
  const errorText = useErrorText();
  const like = useLike("post", post.id, { liked: post.liked, count: post.likeCount });
  const [loadedAll, setLoadedAll] = useState<{ comments: FeedComment[]; asOf: string } | null>(
    null,
  );
  const [added, setAdded] = useState<FeedComment[]>([]);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [edits, setEdits] = useState<Record<string, Partial<FeedComment>>>({});
  const [replyTo, setReplyTo] = useState<{ topId: string; mention: Mention | null } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();
  const authorName = post.author.name || tc("unnamed");
  const formId = `commento-${post.id}`;

  // Conteggio: quelli contati dal server, più gli arrivati dopo, meno gli eliminati qui.
  const base = loadedAll?.comments ?? post.comments;
  const asOf = loadedAll?.asOf ?? post.commentsAsOf;
  const baseIds = new Set(base.map((comment) => comment.id));
  const baseTotal = loadedAll ? loadedAll.comments.length : post.commentCount;
  const all = uniqueById([...base, ...incoming, ...added])
    .filter((comment) => !removed.has(comment.id))
    .map((comment) => ({ ...comment, ...edits[comment.id] }));
  const asOfTime = Date.parse(asOf);
  const extra = all.filter(
    (comment) => !baseIds.has(comment.id) && Date.parse(comment.createdAt) > asOfTime,
  ).length;
  const removedKnown = [...removed].filter((id) => baseIds.has(id)).length;
  const total = Math.max(0, baseTotal + extra - removedKnown);
  const everything = allLoaded || loadedAll !== null;
  const tops = all
    .filter((comment) => comment.parentId === null)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const topIds = new Set(tops.map((comment) => comment.id));
  const shown = all.filter((comment) => comment.parentId === null || topIds.has(comment.parentId));
  const hidden = !everything && total > shown.length;

  function loadAll() {
    setLoadError(null);
    startLoading(async () => {
      const result = await loadCommentsAction(post.id);
      if (!result.ok) return setLoadError(errorText(result.error) ?? null);
      setLoadedAll(result.data);
    });
  }

  function onRemoved(comment: FeedComment) {
    const ids = [
      comment.id,
      ...all.filter((reply) => reply.parentId === comment.id).map((reply) => reply.id),
    ];
    setRemoved((current) => new Set([...current, ...ids]));
  }

  function reply(comment: FeedComment) {
    const topId = comment.parentId ?? comment.id;
    const mention =
      comment.mine || !comment.author.name
        ? null
        : { id: comment.authorId, name: comment.author.name };
    setReplyTo({ topId, mention });
  }

  const commentItem = (comment: FeedComment) => (
    <CommentItem
      key={comment.id}
      comment={comment}
      canPost={canPost}
      isStaff={isStaff}
      highlighted={comment.id === highlightId}
      onReply={canPost ? () => reply(comment) : undefined}
      onEdited={(values) => setEdits((current) => ({ ...current, [comment.id]: values }))}
      onRemoved={() => onRemoved(comment)}
    />
  );

  return (
    <div className="flex flex-col gap-3">
      {like.count > 0 || total > 0 ? (
        <div className="flex justify-between text-sm font-medium text-muted-foreground">
          <span>{like.count > 0 ? tl("count", { count: like.count }) : null}</span>
          <span>{total > 0 ? t("count", { count: total }) : null}</span>
        </div>
      ) : null}
      {canPost ? (
        <div className="-mx-5 flex border-t px-3 pt-1">
          <LikeButton
            liked={like.liked}
            disabled={like.pending}
            onToggle={like.toggle}
            label={tl("postLabel", { name: authorName })}
          />
          <button
            type="button"
            onClick={() => document.getElementById(formId)?.focus()}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[14px] text-sm font-bold text-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <MessageCircle aria-hidden className="size-5" />
            {t("comment")}
          </button>
        </div>
      ) : null}

      {hidden ? (
        <div className="flex flex-col items-start gap-1">
          <Button
            type="button"
            variant="ghost"
            className="-ml-3 min-h-11 font-semibold"
            onClick={loadAll}
            disabled={loading}
          >
            {loading ? t("loading") : t("showAll", { count: total })}
          </Button>
          {loadError ? (
            <p role="alert" className="text-sm text-destructive">
              {loadError}
            </p>
          ) : null}
        </div>
      ) : null}

      {tops.length ? (
        <ul aria-label={t("listLabel", { name: authorName })} className="flex flex-col gap-3">
          {tops.map((top) => {
            const replies = shown
              .filter((comment) => comment.parentId === top.id)
              .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
            return (
              <li key={top.id} className="flex flex-col gap-3">
                {commentItem(top)}
                {replies.length || replyTo?.topId === top.id ? (
                  <ul className="ml-11 flex flex-col gap-3">
                    {replies.map((comment) => (
                      <li key={comment.id}>{commentItem(comment)}</li>
                    ))}
                    {replyTo?.topId === top.id ? (
                      <li>
                        <CommentForm
                          key={`${top.id}-${replyTo.mention?.id ?? ""}`}
                          id={`risposta-${top.id}`}
                          postId={post.id}
                          parentId={top.id}
                          viewer={viewer}
                          label={t("replyLabel", { name: top.author.name || tc("unnamed") })}
                          initialMention={replyTo.mention}
                          autoFocus
                          onDone={(comment) => {
                            setAdded((current) => [...current, comment]);
                            setReplyTo(null);
                          }}
                          onCancel={() => setReplyTo(null)}
                        />
                      </li>
                    ) : null}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {canPost ? (
        <CommentForm
          id={formId}
          postId={post.id}
          parentId={null}
          viewer={viewer}
          label={t("label")}
          onDone={(comment) => setAdded((current) => [...current, comment])}
        />
      ) : null}
    </div>
  );
}

type CommentFormProps = {
  id: string;
  postId: string;
  parentId: string | null;
  viewer: Viewer;
  label: string;
  /** Risposta: la persona a cui si risponde, già menzionata. */
  initialMention?: Mention | null;
  /** Modifica di un commento esistente. */
  edit?: { commentId: string; body: string; mentions: Mention[] };
  autoFocus?: boolean;
  onDone: (comment: FeedComment) => void;
  onEdited?: (values: { body: string; mentions: Mention[] }) => void;
  onCancel?: () => void;
};

/** Campo del commento: Invio pubblica, Maiuscole+Invio va a capo, @ menziona. */
function CommentForm({
  id,
  postId,
  parentId,
  viewer,
  label,
  initialMention = null,
  edit,
  autoFocus,
  onDone,
  onEdited,
  onCancel,
}: CommentFormProps) {
  const t = useTranslations("board.comments");
  const tc = useTranslations("common.actions");
  const errorText = useErrorText();
  const prefill = initialMention?.id ? `@${initialMention.name} ` : "";
  const [body, setBody] = useState(edit?.body ?? prefill);
  const [mentions, setMentions] = useState<Mention[]>(
    edit?.mentions ?? (initialMention?.id ? [initialMention] : []),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    if (pending) return;
    const kept = keepMentions(body, mentions);
    const mentionIds = kept.map((mention) => mention.id);
    const parsed = edit
      ? updateCommentSchema.safeParse({ commentId: edit.commentId, body, mentionIds })
      : commentSchema.safeParse({ postId, parentId, body, mentionIds });
    if (!parsed.success) {
      setError(errorText(parsed.error.issues[0]?.message) ?? null);
      return;
    }
    setError(null);
    startTransition(async () => {
      if (edit) {
        const result = await updateCommentAction(parsed.data);
        if (!result.ok) return setError(errorText(result.error) ?? null);
        onEdited?.({ body: body.trim(), mentions: kept });
        return;
      }
      const result = await createCommentAction(parsed.data);
      if (!result.ok) return setError(errorText(result.error) ?? null);
      setBody("");
      setMentions([]);
      onDone(result.data);
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      noValidate
      className="flex flex-col gap-2"
    >
      <div className="flex items-start gap-2">
        {edit ? null : (
          <UserAvatar name={viewer.name} imageUrl={viewer.avatarUrl} className="size-9 shrink-0" />
        )}
        <Label htmlFor={id} className="sr-only">
          {label}
        </Label>
        <MentionTextarea
          id={id}
          value={body}
          onValueChange={setBody}
          mentions={mentions}
          onMentionsChange={setMentions}
          onSubmitShortcut={submit}
          placeholder={edit ? undefined : t("placeholder")}
          rows={1}
          maxLength={COMMENT_MAX_LENGTH}
          autoFocus={autoFocus}
          disabled={pending}
          aria-describedby={error ? `${id}-errore` : undefined}
          className="min-h-11 rounded-[22px] px-4 py-2.5 text-base"
        />
        <Button
          type="submit"
          size="icon"
          className="size-11 shrink-0 rounded-full"
          disabled={pending || body.trim().length === 0}
          aria-label={edit ? tc("save") : t("send")}
        >
          <SendHorizontal aria-hidden />
        </Button>
      </div>
      {error ? (
        <div id={`${id}-errore`}>
          <FormAlert tone="error">{error}</FormAlert>
        </div>
      ) : null}
      {onCancel ? (
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 self-start"
          onClick={onCancel}
          disabled={pending}
        >
          {tc("cancel")}
        </Button>
      ) : null}
    </form>
  );
}

type CommentItemProps = {
  comment: FeedComment;
  canPost: boolean;
  isStaff: boolean;
  highlighted: boolean;
  onReply?: () => void;
  onEdited: (values: Partial<FeedComment>) => void;
  onRemoved: () => void;
};

function CommentItem({
  comment,
  canPost,
  isStaff,
  highlighted,
  onReply,
  onEdited,
  onRemoved,
}: CommentItemProps) {
  const t = useTranslations("board.comments");
  const tl = useTranslations("board.likes");
  const tp = useTranslations("board.post");
  const tc = useTranslations("common");
  const { pending, run } = useServerAction();
  const like = useLike("comment", comment.id, { liked: comment.liked, count: comment.likeCount });
  const [editing, setEditing] = useState(false);
  const name = comment.author.name || tc("unnamed");
  const own = comment.mine && canPost;
  const hide = isStaff && !comment.mine;
  const domId = `commento-${comment.id}`;

  useEffect(() => {
    if (highlighted) document.getElementById(domId)?.scrollIntoView({ block: "center" });
  }, [highlighted, domId]);

  return (
    <div
      id={domId}
      className={cn(
        "flex gap-2 rounded-[14px]",
        highlighted && "ring-3 ring-brand/40 ring-offset-4 ring-offset-card",
      )}
    >
      <UserAvatar name={name} imageUrl={comment.author.avatarUrl} className="size-9 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {editing ? (
          <CommentForm
            id={`${domId}-modifica`}
            postId={comment.postId}
            parentId={comment.parentId}
            viewer={{ name, avatarUrl: comment.author.avatarUrl }}
            label={t("editLabel")}
            edit={{ commentId: comment.id, body: comment.body, mentions: comment.mentions }}
            autoFocus
            onDone={() => undefined}
            onEdited={(values) => {
              onEdited({ ...values, editedAt: new Date().toISOString() });
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <div className="self-start rounded-[14px] bg-muted px-3 py-2 text-base">
            <p className="flex flex-wrap items-center gap-x-2 font-semibold">
              {name}
              {comment.author.isStaff ? (
                <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-brand-foreground">
                  {tp("coach")}
                </span>
              ) : null}
            </p>
            <PostBody body={comment.body} mentions={comment.mentions} className="leading-6" />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-1 pl-1 text-sm text-muted-foreground">
          <span className="px-1 font-medium">
            <PostTime value={comment.createdAt} />
            {comment.editedAt ? ` · ${tp("edited")}` : null}
          </span>
          {like.count > 0 ? (
            <span className="px-1 font-medium">{tl("count", { count: like.count })}</span>
          ) : null}
          {canPost ? (
            <LikeButton
              variant="inline"
              liked={like.liked}
              disabled={like.pending}
              onToggle={like.toggle}
              label={tl("commentLabel", { name })}
            />
          ) : null}
          {onReply ? (
            <button
              type="button"
              onClick={onReply}
              aria-label={t("replyTo", { name })}
              className="inline-flex min-h-11 items-center rounded-[14px] px-2 font-bold text-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {t("reply")}
            </button>
          ) : null}
          {own && !editing ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label={t("edit")}
              onClick={() => setEditing(true)}
            >
              <Pencil aria-hidden />
            </Button>
          ) : null}
          {own || hide ? (
            <ConfirmButton
              variant="ghost"
              size="icon"
              ariaLabel={hide ? t("hide") : t("delete")}
              title={hide ? t("hideTitle") : t("deleteTitle")}
              description={hide ? t("hideDescription", { name }) : t("deleteDescription")}
              confirmLabel={hide ? t("hide") : t("delete")}
              destructive
              pending={pending}
              onConfirm={(close) =>
                run(() => deleteCommentAction(comment.id), hide ? t("hidden") : t("deleted"), {
                  onDone: () => {
                    close();
                    onRemoved();
                  },
                })
              }
            >
              {hide ? <EyeOff aria-hidden /> : <Trash2 aria-hidden />}
            </ConfirmButton>
          ) : null}
        </div>
      </div>
    </div>
  );
}
