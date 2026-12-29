"use client";

import { closestCenter, DndContext } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Ellipsis, ExternalLink, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { ConfirmButton } from "@/components/confirm-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/components/use-server-action";
import { cn } from "@/lib/utils";
import type { ModuleOption } from "@/lib/modules";
import { deleteVideoAction, reorderVideosAction } from "@/server/actions/videos.actions";
import type { AdminVideo } from "@/server/services/videos.service";

import { DragHandle } from "./drag-handle";
import { useSortableList } from "./use-sortable-list";
import { VideoDialog } from "./video-dialog";

const CELL = "px-3 py-3";

/**
 * Video del modulo (A-08): anteprima, data e "Aperto da N clienti", ordinabili. Le bozze
 * hanno un'etichetta accanto al titolo. Il titolo e la matita aprono la stessa modale
 * dell'aggiunta, già compilata; il cestino elimina dopo una conferma.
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
    <div className="@container relative overflow-x-auto border-t">
      <DndContext
        sensors={list.sensors}
        collisionDetection={closestCenter}
        onDragEnd={list.onDragEnd}
        accessibility={list.accessibility}
      >
        <table className="w-full min-w-[560px] text-left text-base">
          <caption className="sr-only">{t("caption", { title: moduleTitle })}</caption>
          <thead className="border-b bg-muted text-sm whitespace-nowrap text-muted-foreground">
            <tr>
              <th scope="col" className={`${CELL} w-14 pr-0 pl-3 font-medium`}>
                <span className="sr-only">{t("order")}</span>
              </th>
              <th scope="col" className={`${CELL} font-medium`}>
                {t("video")}
              </th>
              <th scope="col" className={`${CELL} font-medium`}>
                {t("added")}
              </th>
              <th scope="col" className={`${CELL} font-medium`}>
                {t("openedBy")}
              </th>
              <th scope="col" className={`${CELL} pr-4 font-medium`}>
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
  const shortUrl = `youtu.be/${video.youtubeId}`;
  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "border-b last:border-b-0 hover:bg-muted/60",
        isDragging && "relative z-10 bg-card shadow-lg",
      )}
    >
      <td className={`${CELL} pr-0 pl-3`}>
        <DragHandle
          title={video.title}
          attributes={attributes}
          listeners={listeners}
          disabled={disabled}
        />
      </td>
      <td className={CELL}>
        <div className="flex items-center gap-3">
          <Thumbnail src={video.thumbnailUrl} />
          <div className="flex min-w-0 flex-col items-start">
            <div className="flex flex-wrap items-center gap-x-2">
              <button
                type="button"
                onClick={onEdit}
                className="min-h-11 text-left text-base font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {video.title}
              </button>
              {video.status === "draft" ? (
                <Badge variant="sand" className="h-auto px-2.5 py-1 text-sm">
                  {t("draft")}
                </Badge>
              ) : null}
              {video.isWelcome ? (
                <Badge variant="success" className="h-auto px-2.5 py-1 text-sm">
                  {t("welcome")}
                </Badge>
              ) : null}
            </div>
            <a
              href={`https://${shortUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("openOnYoutube", { url: shortUrl })}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {shortUrl}
              <ExternalLink aria-hidden className="size-3.5" />
            </a>
          </div>
        </div>
      </td>
      <td className={`${CELL} whitespace-nowrap`}>
        {format.dateTime(new Date(video.date), "shortDay")}
      </td>
      <td className={`${CELL} whitespace-nowrap`}>
        <Badge variant="success" className="h-auto px-2.5 py-1 text-sm">
          {t("openedByCount", { count: video.openedBy })}
        </Badge>
      </td>
      <td className={`${CELL} pr-4`}>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("edit", { title: video.title })}
            onClick={onEdit}
          >
            <Pencil aria-hidden className="size-5" />
          </Button>
          <DeleteVideoButton video={video} />
        </div>
      </td>
    </tr>
  );
}

/** Anteprima di YouTube; se non si carica resta un riquadro grigio. */
function Thumbnail({ src }: { src: string }) {
  const t = useTranslations("videos.table");
  const [failed, setFailed] = useState(false);
  // Solo se la tabella ha spazio: su schermi stretti il titolo conta di più.
  const box = "hidden h-[54px] w-24 shrink-0 rounded-xl @[44rem]:flex";
  if (failed) {
    return (
      <span
        role="img"
        aria-label={t("noThumbnail")}
        className={cn(box, "items-center justify-center bg-muted text-muted-foreground")}
      >
        <Ellipsis aria-hidden className="size-6" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- anteprima pubblica di YouTube
    <img
      src={src}
      alt=""
      width={96}
      height={54}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn(box, "bg-muted object-cover")}
    />
  );
}

/** Cestino della riga: stessa conferma della modale, poi la pagina si aggiorna. */
function DeleteVideoButton({ video }: { video: AdminVideo }) {
  const t = useTranslations("videos");
  const router = useRouter();
  const { pending, run } = useServerAction();
  return (
    <ConfirmButton
      pending={pending}
      size="icon"
      ariaLabel={t("table.delete", { title: video.title })}
      destructive
      title={t("dialog.deleteTitle")}
      description={t("dialog.deleteDescription", { title: video.title })}
      confirmLabel={t("dialog.deleteConfirm")}
      onConfirm={(close) =>
        run(() => deleteVideoAction(video.id), t("dialog.toast.deleted", { title: video.title }), {
          onDone: () => {
            close();
            router.refresh();
          },
        })
      }
    >
      <Trash2 aria-hidden className="size-5" />
    </ConfirmButton>
  );
}
