"use client";

import { closestCenter, DndContext } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Pencil } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { enumKey } from "@/i18n/keys";
import { cn } from "@/lib/utils";
import type { ModuleOption } from "@/lib/modules";
import { formatDuration } from "@/lib/youtube";
import { reorderVideosAction } from "@/server/actions/videos.actions";
import type { AdminVideo } from "@/server/services/videos.service";

import { DragHandle } from "./drag-handle";
import { useSortableList } from "./use-sortable-list";
import { VideoDialog } from "./video-dialog";

const CELL = "px-3 py-2";

/**
 * Video del modulo (A-08): anteprima, stato, data e "Aperto da N clienti", ordinabili.
 * Il titolo e "Modifica" aprono la stessa modale dell'aggiunta, già compilata.
 */
export function VideosTable({
  moduleId,
  moduleTitle,
  videos,
  modules,
}: {
  moduleId: string;
  moduleTitle: string;
  videos: AdminVideo[];
  modules: ModuleOption[];
}) {
  const t = useTranslations("videos.table");
  const list = useSortableList(videos, (ids) => reorderVideosAction({ moduleId, ids }));
  const [editing, setEditing] = useState<AdminVideo | null>(null);
  const [open, setOpen] = useState(false);

  function edit(video: AdminVideo) {
    setEditing(video);
    setOpen(true);
  }

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <DndContext
        sensors={list.sensors}
        collisionDetection={closestCenter}
        onDragEnd={list.onDragEnd}
        accessibility={list.accessibility}
      >
        <table className="w-full min-w-[820px] text-left text-base">
          <caption className="sr-only">{t("caption", { title: moduleTitle })}</caption>
          <thead className="border-b bg-muted text-sm text-muted-foreground">
            <tr>
              <th scope="col" className={`${CELL} w-14 font-medium`}>
                {t("order")}
              </th>
              <th scope="col" className={`${CELL} font-medium`}>
                {t("video")}
              </th>
              <th scope="col" className={`${CELL} font-medium`}>
                {t("status")}
              </th>
              <th scope="col" className={`${CELL} font-medium`}>
                {t("added")}
              </th>
              <th scope="col" className={`${CELL} font-medium`}>
                {t("openedBy")}
              </th>
              <th scope="col" className={`${CELL} font-medium`}>
                <span className="sr-only">{t("actions")}</span>
              </th>
            </tr>
          </thead>
          <SortableContext items={list.ids} strategy={verticalListSortingStrategy}>
            <tbody>
              {list.sorted.map((video) => (
                <VideoRow
                  key={video.id}
                  video={video}
                  disabled={list.pending}
                  onEdit={() => edit(video)}
                />
              ))}
            </tbody>
          </SortableContext>
        </table>
      </DndContext>
      {editing ? (
        <VideoDialog
          open={open}
          onOpenChange={setOpen}
          modules={modules}
          defaultModuleId={moduleId}
          video={editing}
        />
      ) : null}
    </div>
  );
}

function VideoRow({
  video,
  disabled,
  onEdit,
}: {
  video: AdminVideo;
  disabled: boolean;
  onEdit: () => void;
}) {
  const t = useTranslations("videos.table");
  const format = useFormatter();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: video.id,
    disabled,
  });
  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("border-b last:border-b-0", isDragging && "relative z-10 bg-card shadow-lg")}
    >
      <td className={CELL}>
        <DragHandle
          title={video.title}
          attributes={attributes}
          listeners={listeners}
          disabled={disabled}
        />
      </td>
      <td className={CELL}>
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- anteprima pubblica di YouTube */}
          <img
            src={video.thumbnailUrl}
            alt=""
            width={96}
            height={54}
            loading="lazy"
            className="h-[54px] w-24 shrink-0 rounded-lg bg-muted object-cover"
          />
          <div className="flex min-w-0 flex-col items-start">
            <button
              type="button"
              onClick={onEdit}
              className="min-h-11 text-left font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {video.title}
            </button>
            <span className="text-sm text-muted-foreground">
              {video.durationSeconds
                ? t("sourceWithDuration", { duration: formatDuration(video.durationSeconds) })
                : t("source")}
            </span>
          </div>
        </div>
      </td>
      <td className={CELL}>
        <Badge variant={video.status === "published" ? "aqua" : "secondary"}>
          {t(`statuses.${enumKey(video.status)}`)}
        </Badge>
      </td>
      <td className={`${CELL} whitespace-nowrap`}>
        {format.dateTime(new Date(video.date), "shortDay")}
      </td>
      <td className={`${CELL} whitespace-nowrap`}>
        {t("openedByCount", { count: video.openedBy })}
      </td>
      <td className={CELL}>
        <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={onEdit}>
          <Pencil aria-hidden data-icon="inline-start" />
          {t.rich("edit", {
            title: video.title,
            sr: (chunks) => <span className="sr-only">{chunks}</span>,
          })}
        </Button>
      </td>
    </tr>
  );
}
