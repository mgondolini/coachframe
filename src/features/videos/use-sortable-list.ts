"use client";

import {
  type Announcements,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { useErrorText } from "@/i18n/use-error-text";
import type { ActionResult } from "@/lib/action-result";
import { moveId } from "@/lib/modules";

/**
 * Elenco ordinabile con il trascinamento, anche da tastiera (A-08). L'ordine cambia subito;
 * se il salvataggio non riesce torna com'era.
 */
export function useSortableList<T extends { id: string; title: string }>(
  items: T[],
  save: (ids: string[]) => Promise<ActionResult>,
) {
  const t = useTranslations("videos.drag");
  const tTree = useTranslations("videos.tree");
  const errorText = useErrorText();
  const [order, setOrder] = useState<string[] | null>(null);
  const [pending, startTransition] = useTransition();
  // Se i dati arrivano aggiornati dal server, l'ordine locale si riparte da quelli.
  const serverIds = items.map((item) => item.id);
  const ids =
    order && order.length === serverIds.length && order.every((id) => serverIds.includes(id))
      ? order
      : serverIds;

  // Frecce su e giù: un posto alla volta nell'ordine dell'elenco, anche quando le righe hanno
  // altezze diverse (un modulo con i suoi sottomoduli è più alto degli altri).
  const coordinateGetter: KeyboardCoordinateGetter = (event, { context, currentCoordinates }) => {
    if (event.code !== "ArrowUp" && event.code !== "ArrowDown") return undefined;
    event.preventDefault();
    const { active, over, droppableRects, collisionRect } = context;
    if (!active || !collisionRect) return undefined;
    const index = ids.indexOf(String(over?.id ?? active.id));
    const target = ids[event.code === "ArrowUp" ? index - 1 : index + 1];
    const rect = target ? droppableRects.get(target) : undefined;
    if (!rect) return undefined;
    const top = event.code === "ArrowUp" ? rect.top : rect.top + rect.height - collisionRect.height;
    return { x: currentCoordinates.x, y: currentCoordinates.y + (top - collisionRect.top) };
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter }),
  );
  const byId = new Map(items.map((item) => [item.id, item]));
  const sorted = ids.map((id) => byId.get(id) as T);

  function title(id: string | number) {
    return byId.get(String(id))?.title ?? "";
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => t("picked", { title: title(active.id) }),
    onDragOver: ({ active, over }) =>
      over
        ? t("over", {
            title: title(active.id),
            position: ids.indexOf(String(over.id)) + 1,
            total: ids.length,
          })
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? t("dropped", {
            title: title(active.id),
            position: ids.indexOf(String(over.id)) + 1,
            total: ids.length,
          })
        : t("cancelled"),
    onDragCancel: () => t("cancelled"),
  };

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const previous = ids;
    const next = moveId(ids, String(active.id), String(over.id));
    setOrder(next);
    startTransition(async () => {
      const result = await save(next);
      if (!result.ok) {
        setOrder(previous);
        toast.error(errorText(result.error));
        return;
      }
      toast.success(tTree("saved"));
    });
  }

  return {
    ids,
    sorted,
    sensors,
    pending,
    onDragEnd,
    accessibility: { announcements, screenReaderInstructions: { draggable: t("instructions") } },
  };
}
