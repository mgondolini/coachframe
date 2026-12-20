"use client";

import { EllipsisVertical, Pencil, Pin, PinOff, Tags, Trash2, EyeOff } from "lucide-react";
import Link from "next/link";
import { useFormatter, useNow, useTranslations } from "next-intl";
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
import type { FeedPost } from "@/server/services/posts.service";

import { PostDialog } from "./post-dialog";
import type { PickerTopic } from "./topic-picker";

const DAY_MS = 24 * 60 * 60 * 1000;

/** "5 minuti fa" nell'ultima settimana, poi la data. */
function PostTime({ value }: { value: string }) {
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const date = new Date(value);
  const recent = now.getTime() - date.getTime() < 7 * DAY_MS;
  return (
    <time dateTime={value} suppressHydrationWarning>
      {recent ? format.relativeTime(date, now) : format.dateTime(date, "dateTime")}
    </time>
  );
}

type PostCardProps = {
  post: FeedPost;
  basePath: string;
  isStaff: boolean;
  /** Chi guarda può scrivere: senza, i propri post non si modificano (sola lettura). */
  canPost: boolean;
  /** Temi per modificare: gli attivi più quelli che il post ha già. */
  topics: PickerTopic[];
  onRemoved: (id: string) => void;
  onChanged: (id: string, values: Partial<FeedPost>) => void;
};

/** Un post della bacheca (B-06): quelli dello staff hanno sfondo viola chiaro e "Coach". */
export function PostCard({
  post,
  basePath,
  isStaff,
  canPost,
  topics,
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
        post.author.isStaff ? "border-staff-post-border bg-staff-post" : "bg-card",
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
                className="-mt-1 -mr-2 size-11 shrink-0"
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
      <p className="text-base leading-6 break-words whitespace-pre-wrap">{post.body}</p>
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

      {dialog ? (
        <PostDialog
          mode={dialog}
          post={{ id: post.id, body: post.body, topicIds: post.topics.map((x) => x.id) }}
          topics={pickable}
          open
          onOpenChange={(open) => !open && setDialog(null)}
          onSaved={(values) =>
            onChanged(post.id, {
              body: values.body,
              editedAt: dialog === "edit" ? new Date().toISOString() : post.editedAt,
              topics: values.topicIds.flatMap((id) => {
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
