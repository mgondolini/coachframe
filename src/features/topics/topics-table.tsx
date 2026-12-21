"use client";

import { closestCenter, DndContext } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Archive, ArchiveRestore, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { TopicBadge, topicColor } from "@/components/topic-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useServerAction } from "@/components/use-server-action";
import { DragHandle } from "@/features/videos/drag-handle";
import { useSortableList } from "@/features/videos/use-sortable-list";
import { cn } from "@/lib/utils";
import { reorderTopicsAction, setTopicArchivedAction } from "@/server/actions/topics.actions";
import type { AdminTopic } from "@/server/services/topics.service";

import { TopicForm } from "./topic-form";

const CELL = "px-3 py-2";

/** Temi della bacheca (A-11): ordine con il trascinamento, numero di post, stato. */
export function TopicsTable({ topics }: { topics: AdminTopic[] }) {
  const t = useTranslations("topics.table");
  const list = useSortableList(
    topics.map((topic) => ({ ...topic, title: topic.name })),
    (ids) => reorderTopicsAction(ids),
  );
  const [editing, setEditing] = useState<AdminTopic | null>(null);
  const [open, setOpen] = useState(false);

  return (
    <div className="relative overflow-x-auto">
      <DndContext
        sensors={list.sensors}
        collisionDetection={closestCenter}
        onDragEnd={list.onDragEnd}
        accessibility={list.accessibility}
      >
        <table className="w-full min-w-[480px] text-left text-base">
          <caption className="sr-only">{t("caption")}</caption>
          <thead className="text-sm whitespace-nowrap text-muted-foreground">
            <tr>
              <th scope="col" className={`${CELL} w-14 pl-0 font-medium`}>
                <span className="sr-only">{t("order")}</span>
              </th>
              <th scope="col" className={`${CELL} font-medium`}>
                {t("topic")}
              </th>
              <th scope="col" className={`${CELL} font-medium`}>
                {t("posts")}
              </th>
              <th scope="col" className={`${CELL} font-medium`}>
                {t("status")}
              </th>
              <th scope="col" className={`${CELL} pr-0 font-medium`}>
                <span className="sr-only">{t("actions")}</span>
              </th>
            </tr>
          </thead>
          <SortableContext items={list.ids} strategy={verticalListSortingStrategy}>
            <tbody>
              {list.sorted.map((topic) => (
                <TopicRow
                  key={topic.id}
                  topic={topic}
                  disabled={list.pending}
                  onEdit={() => {
                    setEditing(topic);
                    setOpen(true);
                  }}
                />
              ))}
            </tbody>
          </SortableContext>
        </table>
      </DndContext>
      {editing ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg">{t("editTitle")}</DialogTitle>
              <DialogDescription className="text-base">{t("editDescription")}</DialogDescription>
            </DialogHeader>
            <TopicForm
              key={editing.id}
              topic={{ id: editing.id, name: editing.name, color: topicColor(editing.color) }}
              onDone={() => setOpen(false)}
            />
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}

function TopicRow({
  topic,
  disabled,
  onEdit,
}: {
  topic: AdminTopic;
  disabled: boolean;
  onEdit: () => void;
}) {
  const t = useTranslations("topics.table");
  const { pending, run } = useServerAction();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: topic.id,
    disabled,
  });

  function toggleArchived() {
    run(
      () => setTopicArchivedAction({ topicId: topic.id, archived: !topic.archived }),
      topic.archived ? t("restored", { name: topic.name }) : t("archived", { name: topic.name }),
    );
  }

  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("border-t", isDragging && "relative z-10 bg-card shadow-lg")}
    >
      <td className={`${CELL} pl-0`}>
        <DragHandle
          title={topic.name}
          attributes={attributes}
          listeners={listeners}
          disabled={disabled}
        />
      </td>
      <td className={CELL}>
        <TopicBadge
          name={topic.name}
          color={topic.color}
          className={cn("font-semibold", topic.archived && "opacity-60")}
        />
      </td>
      <td className={CELL}>{topic.posts}</td>
      <td className={CELL}>
        <Badge variant={topic.archived ? "outline" : "secondary"}>
          {topic.archived ? t("statusArchived") : t("statusActive")}
        </Badge>
      </td>
      <td className={`${CELL} pr-0`}>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={t("edit", { name: topic.name })}
            onClick={onEdit}
          >
            <Pencil aria-hidden />
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="min-h-11"
            disabled={pending}
            onClick={toggleArchived}
            aria-label={
              topic.archived
                ? t("restoreLabel", { name: topic.name })
                : t("archiveLabel", { name: topic.name })
            }
          >
            {topic.archived ? (
              <ArchiveRestore aria-hidden data-icon="inline-start" />
            ) : (
              <Archive aria-hidden data-icon="inline-start" />
            )}
            {topic.archived ? t("restore") : t("archive")}
          </Button>
        </div>
      </td>
    </tr>
  );
}
