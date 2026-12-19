import type { ReactNode } from "react";

import {
  type RichBlock,
  type RichDoc,
  type RichInline,
  type RichListChild,
  type RichListItem,
} from "@/lib/rich-text";
import { cn } from "@/lib/utils";

/**
 * Mostra una nota in formato ricco (V-04). Accetta solo un RichDoc già controllato con
 * richDocSchema e conosce solo i formati ammessi: qualsiasi altro nodo non si vede.
 * I link si aprono sempre in una nuova scheda, con rel="noopener noreferrer".
 */
export function RichTextView({ doc, className }: { doc: RichDoc; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3 text-base break-words text-foreground", className)}>
      {doc.content.map((block, index) => (
        <Block key={index} block={block} />
      ))}
    </div>
  );
}

function Block({ block }: { block: RichBlock | RichListChild }) {
  switch (block.type) {
    case "paragraph":
      return <p className="min-h-[1lh]">{inline(block.content)}</p>;
    case "heading":
      // Sotto il titolo della sezione (h2): Titolo → h3, Sottotitolo → h4.
      return block.attrs.level === 2 ? (
        <h3 className="text-lg font-semibold">{inline(block.content)}</h3>
      ) : (
        <h4 className="text-base font-semibold">{inline(block.content)}</h4>
      );
    case "bulletList":
      return <ul className="flex list-disc flex-col gap-1 pl-6">{items(block.content)}</ul>;
    case "orderedList":
      return (
        <ol start={block.attrs?.start} className="flex list-decimal flex-col gap-1 pl-6">
          {items(block.content)}
        </ol>
      );
    default:
      return null;
  }
}

function items(list: RichListItem[]): ReactNode {
  return list.map((item, index) => (
    <li key={index} className="[&>*+*]:mt-1">
      {item.content.map((child, childIndex) => (
        <Block key={childIndex} block={child} />
      ))}
    </li>
  ));
}

function inline(content: RichInline[] | undefined): ReactNode {
  return content?.map((node, index) => {
    if (node.type === "hardBreak") return <br key={index} />;
    let element: ReactNode = node.text;
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold") element = <strong>{element}</strong>;
      else if (mark.type === "italic") element = <em>{element}</em>;
      else if (mark.type === "strike") element = <s>{element}</s>;
      else if (mark.type === "link") {
        element = (
          <a
            href={mark.attrs.href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-brand underline underline-offset-4"
          >
            {element}
          </a>
        );
      }
    }
    return <span key={index}>{element}</span>;
  });
}
