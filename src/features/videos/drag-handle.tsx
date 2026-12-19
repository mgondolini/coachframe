"use client";

import type { DraggableAttributes, DraggableSyntheticListeners } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import { useTranslations } from "next-intl";

type DragHandleProps = {
  title: string;
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
  disabled?: boolean;
};

/** Maniglia da 44 px per trascinare una riga, anche con la tastiera (Spazio e frecce). */
export function DragHandle({ title, attributes, listeners, disabled }: DragHandleProps) {
  const t = useTranslations("videos.drag");
  return (
    <button
      type="button"
      {...attributes}
      {...listeners}
      disabled={disabled}
      aria-label={t("handle", { title })}
      className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
    >
      <GripVertical aria-hidden className="size-5" />
    </button>
  );
}
