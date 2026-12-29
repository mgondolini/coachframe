"use client";

import { useTranslations } from "next-intl";
import { Fragment, type ReactNode, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { type Mention, splitMentions } from "@/lib/mentions";
import type { PostDoc, PostInline, PostText } from "@/lib/post-doc";
import { cn } from "@/lib/utils";
import type { PostImage } from "@/server/services/posts.service";

import { PostBody } from "./post-body";

function withMentions(text: string, mentions: Mention[]): ReactNode {
  return splitMentions(text, mentions).map((segment, index) =>
    "mention" in segment ? (
      <span
        key={index}
        data-mention={segment.mention.id}
        className="rounded-md bg-secondary px-1 font-bold text-foreground"
      >
        {segment.text}
      </span>
    ) : (
      <Fragment key={index}>{segment.text}</Fragment>
    ),
  );
}

function TextNode({ node, mentions }: { node: PostText; mentions: Mention[] }) {
  let content: ReactNode = withMentions(node.text, mentions);
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") content = <strong>{content}</strong>;
    else if (mark.type === "italic") content = <em>{content}</em>;
    else
      content = (
        <a
          href={mark.attrs.href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-brand underline underline-offset-4"
        >
          {content}
        </a>
      );
  }
  return content;
}

function Inline({ content, mentions }: { content?: PostInline[]; mentions: Mention[] }) {
  return (content ?? []).map((node, index) =>
    node.type === "hardBreak" ? (
      <br key={index} />
    ) : (
      <TextNode key={index} node={node} mentions={mentions} />
    ),
  );
}

/** Testo formattato del post (B-01) con le menzioni evidenziate (B-05). */
function PostDocView({ doc, mentions }: { doc: PostDoc; mentions: Mention[] }) {
  return (
    <div className="flex flex-col gap-2 text-base leading-6 wrap-anywhere">
      {doc.content.map((block, index) =>
        block.type === "paragraph" ? (
          <p key={index} className="min-h-[1lh]">
            <Inline content={block.content} mentions={mentions} />
          </p>
        ) : (
          <ul key={index} className="list-disc pl-6">
            {block.content.map((item, itemIndex) => (
              <li key={itemIndex}>
                {item.content.map((paragraph, paragraphIndex) => (
                  <p key={paragraphIndex}>
                    <Inline content={paragraph.content} mentions={mentions} />
                  </p>
                ))}
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

/** Foto del post: una grande, o in griglia; un clic la apre a grandezza piena. */
function PostImages({ images, authorName }: { images: PostImage[]; authorName: string }) {
  const t = useTranslations("board.images");
  const [open, setOpen] = useState<number | null>(null);
  const current = open === null ? null : images[open];
  const total = images.length;

  return (
    <>
      <ul
        aria-label={t("postLabel", { count: total })}
        className={cn("grid gap-2", total > 1 && "grid-cols-2")}
      >
        {images.map((image, index) => (
          <li key={image.path} className={cn(total === 3 && index === 0 && "col-span-2")}>
            <button
              type="button"
              onClick={() => setOpen(index)}
              className="block w-full overflow-hidden rounded-lg border outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- link firmato e temporaneo dello storage */}
              <img
                src={image.url}
                alt={t("alt", { number: index + 1, total, name: authorName })}
                loading="lazy"
                className={cn(
                  "w-full object-cover",
                  total === 1 ? "max-h-[32rem]" : "aspect-[4/3]",
                )}
              />
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={current !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="text-lg">
              {t("viewerTitle", { number: (open ?? 0) + 1, total })}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {t("viewerDescription", { name: authorName })}
            </DialogDescription>
          </DialogHeader>
          {current ? (
            // eslint-disable-next-line @next/next/no-img-element -- link firmato e temporaneo dello storage
            <img
              src={current.url}
              alt={t("alt", { number: (open ?? 0) + 1, total, name: authorName })}
              className="max-h-[calc(100dvh-10rem)] w-full rounded-lg object-contain"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

type PostContentProps = {
  body: string;
  doc: PostDoc | null;
  mentions: Mention[];
  images: PostImage[];
  authorName: string;
};

/** Testo e foto di un post: formattato se scritto con l'editor, altrimenti testo semplice. */
export function PostContent({ body, doc, mentions, images, authorName }: PostContentProps) {
  return (
    <>
      {doc ? (
        <PostDocView doc={doc} mentions={mentions} />
      ) : (
        <PostBody body={body} mentions={mentions} className="text-base leading-6" />
      )}
      {images.length ? <PostImages images={images} authorName={authorName} /> : null}
    </>
  );
}
