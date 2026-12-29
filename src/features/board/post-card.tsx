"use client";

import { EllipsisVertical, Pencil, Pin, PinOff, Tags, Trash2, EyeOff } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { TopicBadge } from "@/components/topic-badge";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useServerAction } from "@/components/use-server-action";
import { UserAvatar } from "@/components/user-avatar";
import { topicSlug } from "@/lib/board";
import { cn } from "@/lib/utils";
import { deletePostAction, setPostPinnedAction } from "@/server/actions/posts.actions";
import type { FeedComment, FeedPost } from "@/server/services/posts.service";

import { PostInteractions, type Viewer } from "./comments";
import { PostContent } from "./post-content";
import { PostDialog } from "./post-dialog";
import { PostTime } from "./post-time";
import type { PickerTopic } from "./topic-picker";

type PostCardProps = {
  post: FeedPost;
  basePath: string;
  isStaff: boolean;
  /** Chi guarda può scrivere: senza, i propri post non si modificano (sola lettura). */
  canPost: boolean;
  /** Temi per modificare: gli attivi più quelli che il post ha già. */
  topics: PickerTopic[];
  viewer: Viewer;
  /** Commenti arrivati in tempo reale. */
  incomingComments?: FeedComment[];
  /** Pagina del post: tutti i commenti sono già caricati. */
  allComments?: boolean;
  highlightCommentId?: string | null;
  onRemoved: (id: string) => void;
  onChanged: (id: string, values: Partial<FeedPost>) => void;
};

const NO_COMMENTS: FeedComment[] = [];

/** Un post della bacheca (B-06): quelli dello staff hanno bordo viola, ombra e "Coach". */
export function PostCard({
  post,
  basePath,
  isStaff,
  canPost,
  topics,
  viewer,
  incomingComments = NO_COMMENTS,
  allComments = false,
  highlightCommentId = null,
  onRemoved,
  onChanged,
}: PostCardProps) {
  const t = useTranslations("board.post");
  const tc = useTranslations("common");
  const { pending, run } = useServerAction();
  const [dialog, setDialog] = useState<"edit" | "topics" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const own = post.mine && canPost;
  const hide = isStaff && !post.mine;
  const name = post.author.name || tc("unnamed");
  const pickable = [
    ...topics,
    ...post.topics.filter((topic) => !topics.some((x) => x.id === topic.id)),
  ];
  const hasActions = own || isStaff;

  function togglePin() {
    run(
      () => setPostPinnedAction({ postId: post.id, pinned: !post.pinned }),
      post.pinned ? t("unpinned") : t("pinnedDone"),
      { onDone: () => onChanged(post.id, { pinned: !post.pinned }) },
    );
  }

  function remove(close: () => void) {
    run(() => deletePostAction(post.id), hide ? t("hidden") : t("deleted"), {
      onDone: () => {
        close();
        onRemoved(post.id);
      },
    });
  }

  return (
    <article
      aria-labelledby={`post-${post.id}-autore`}
      className={cn(
        "flex flex-col gap-3 rounded-[20px] border p-5",
        post.author.isStaff ? "border-staff-post-border bg-staff-post shadow-md" : "bg-card",
      )}
    >
      {post.pinned ? (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
          <Pin aria-hidden className="size-4" />
          {t("pinned")}
        </p>
      ) : null}
      <header className="flex items-start gap-3">
        <UserAvatar name={name} imageUrl={post.author.avatarUrl} className="size-11 shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 id={`post-${post.id}-autore`} className="text-base font-semibold">
              {name}
            </h3>
            {post.author.isStaff ? (
              <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-brand-foreground">
                {t("coach")}
              </span>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">
            <PostTime value={post.createdAt} />
            {post.editedAt ? ` · ${t("edited")}` : null}
          </p>
        </div>
        {hasActions ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="-mt-1 -mr-2 shrink-0"
                aria-label={t("actions", { name })}
                disabled={pending}
              >
                <EllipsisVertical aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-48">
              {own ? (
                <DropdownMenuItem className="min-h-11" onSelect={() => setDialog("edit")}>
                  <Pencil aria-hidden />
                  {t("edit")}
                </DropdownMenuItem>
              ) : null}
              {isStaff ? (
                <DropdownMenuItem className="min-h-11" onSelect={togglePin}>
                  {post.pinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}
                  {post.pinned ? t("unpin") : t("pin")}
                </DropdownMenuItem>
              ) : null}
              {isStaff && !own ? (
                <DropdownMenuItem className="min-h-11" onSelect={() => setDialog("topics")}>
                  <Tags aria-hidden />
                  {t("fixTopics")}
                </DropdownMenuItem>
              ) : null}
              {own || hide ? (
                <DropdownMenuItem
                  variant="destructive"
                  className="min-h-11"
                  onSelect={() => setConfirming(true)}
                >
                  {hide ? <EyeOff aria-hidden /> : <Trash2 aria-hidden />}
                  {hide ? t("hide") : t("delete")}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </header>
      <PostContent
        body={post.body}
        doc={post.doc}
        mentions={post.mentions}
        images={post.images}
        authorName={name}
      />
      {post.topics.length ? (
        <ul aria-label={t("topics")} className="flex flex-wrap gap-2">
          {post.topics.map((topic) => (
            <li key={topic.id}>
              <Link
                href={`${basePath}?tema=${topicSlug(topic.name)}`}
                aria-label={t("filterBy", { name: topic.name })}
                className="inline-flex min-h-11 items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <TopicBadge name={topic.name} color={topic.color} className="font-semibold" />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <PostInteractions
        post={post}
        incoming={incomingComments}
        canPost={canPost}
        isStaff={isStaff}
        viewer={viewer}
        allLoaded={allComments}
        highlightId={highlightCommentId}
      />

      {dialog ? (
        <PostDialog
          mode={dialog}
          post={{
            id: post.id,
            body: post.body,
            doc: post.doc,
            images: post.images,
            topicIds: post.topics.map((x) => x.id),
            mentions: post.mentions,
          }}
          topics={pickable}
          open
          onOpenChange={(open) => !open && setDialog(null)}
          onSaved={(saved) =>
            onChanged(post.id, {
              ...(saved.post
                ? {
                    body: saved.post.body,
                    doc: saved.post.doc,
                    images: saved.post.images,
                    mentions: saved.post.mentions,
                    editedAt: saved.post.editedAt,
                  }
                : {}),
              topics: saved.topicIds.flatMap((id) => {
                const topic = pickable.find((x) => x.id === id);
                return topic ? [topic] : [];
              }),
            })
          }
        />
      ) : null}

      <Dialog open={confirming} onOpenChange={(next) => !pending && setConfirming(next)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg">
              {hide ? t("hideTitle") : t("deleteTitle")}
            </DialogTitle>
            <DialogDescription className="text-base">
              {hide ? t("hideDescription", { name }) : t("deleteDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" size="lg" disabled={pending}>
                {tc("actions.cancel")}
              </Button>
            </DialogClose>
            <Button
              type="button"
              size="lg"
              variant="destructive"
              disabled={pending}
              onClick={() => remove(() => setConfirming(false))}
            >
              {pending ? tc("actions.wait") : hide ? t("hide") : t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  );
}
