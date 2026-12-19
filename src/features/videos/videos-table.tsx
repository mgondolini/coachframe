"use client";

import { closestCenter, DndContext } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useFormatter, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { enumKey } from "@/i18n/keys";
import { cn } from "@/lib/utils";
import { formatDuration } from "@/lib/youtube";
import { reorderVideosAction } from "@/server/actions/videos.actions";
import type { AdminVideo } from "@/server/services/videos.service";

import { DragHandle } from "./drag-handle";
import { useSortableList } from "./use-sortable-list";

const CELL = "px-3 py-2";

/** Video del modulo (A-08): anteprima, stato, data e "Aperto da N clienti", ordinabili. */
export function VideosTable({
  moduleId,
  moduleTitle,
  videos,
}: {
  moduleId: string;
  moduleTitle: string;
  videos: AdminVideo[];
}) {
  const t = useTranslations("videos.table");
  const list = useSortableList(videos, (ids) => reorderVideosAction({ moduleId, ids }));

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <DndContext
        sensors={list.sensors}
        collisionDetection={closestCenter}
        onDragEnd={list.onDragEnd}
        accessibility={list.accessibility}
      >
        <table className="w-full min-w-[720px] text-left text-base">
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
            </tr>
          </thead>
          <SortableContext items={list.ids} strategy={verticalListSortingStrategy}>
            <tbody>
              {list.sorted.map((video) => (
                <VideoRow key={video.id} video={video} disabled={list.pending} />
              ))}
            </tbody>
          </SortableContext>
        </table>
      </DndContext>
    </div>
  );
}

function VideoRow({ video, disabled }: { video: AdminVideo; disabled: boolean }) {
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
          <div className="flex min-w-0 flex-col">
            <span className="font-medium text-foreground">{video.title}</span>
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
    </tr>
  );
}
