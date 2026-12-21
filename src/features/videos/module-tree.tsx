"use client";

import { closestCenter, DndContext } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Folder } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { TopicBadge } from "@/components/topic-badge";
import type { ModuleNode, ModuleTopic } from "@/lib/modules";
import { cn } from "@/lib/utils";
import { reorderModulesAction } from "@/server/actions/modules.actions";

import { DragHandle } from "./drag-handle";
import { useSortableList } from "./use-sortable-list";

type TreeModule = {
  id: string;
  title: string;
  videoCount: number;
  alwaysIncluded: boolean;
  topic?: ModuleTopic | null;
};

/**
 * Albero dei moduli (A-08): moduli principali e, sotto ciascuno, i sottomoduli. Ogni
 * livello si ordina trascinando la maniglia, anche da tastiera.
 */
export function ModuleTree({
  tree,
  selectedId,
}: {
  tree: ModuleNode[];
  selectedId: string | null;
}) {
  const t = useTranslations("videos.tree");
  return (
    <nav aria-label={t("heading")}>
      <SortableLevel
        parentId={null}
        items={tree}
        selectedId={selectedId}
        renderChildren={(root) =>
          (root as ModuleNode).children.length > 0 ? (
            <SortableLevel
              parentId={root.id}
              items={(root as ModuleNode).children}
              selectedId={selectedId}
              nested
            />
          ) : null
        }
      />
    </nav>
  );
}

type SortableLevelProps = {
  parentId: string | null;
  items: TreeModule[];
  selectedId: string | null;
  nested?: boolean;
  renderChildren?: (item: TreeModule) => React.ReactNode;
};

function SortableLevel({
  parentId,
  items,
  selectedId,
  nested,
  renderChildren,
}: SortableLevelProps) {
  const list = useSortableList(items, (ids) => reorderModulesAction({ parentId, ids }));
  return (
    <DndContext
      sensors={list.sensors}
      collisionDetection={closestCenter}
      onDragEnd={list.onDragEnd}
      accessibility={list.accessibility}
    >
      <SortableContext items={list.ids} strategy={verticalListSortingStrategy}>
        <ul className={cn("flex flex-col gap-1", nested && "mt-1 ml-5 border-l pl-2")}>
          {list.sorted.map((item) => (
            <SortableModule
              key={item.id}
              item={item}
              selected={item.id === selectedId}
              disabled={list.pending}
              nested={nested}
            >
              {renderChildren?.(item)}
            </SortableModule>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function SortableModule({
  item,
  selected,
  disabled,
  nested,
  children,
}: {
  item: TreeModule;
  selected: boolean;
  disabled: boolean;
  nested?: boolean;
  children?: React.ReactNode;
}) {
  const t = useTranslations("videos.tree");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("rounded-xl", isDragging && "relative z-10 bg-card shadow-lg")}
    >
      <div className="flex items-center gap-1">
        <DragHandle
          title={item.title}
          attributes={attributes}
          listeners={listeners}
          disabled={disabled}
        />
        <Link
          href={`/admin/video?modulo=${item.id}`}
          aria-current={selected ? "page" : undefined}
          className={cn(
            "flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-2xl border border-transparent px-3 py-2 text-base outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
            selected && "border-brand/30 bg-wisteria/70 hover:bg-wisteria/70",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "flex shrink-0 items-center justify-center rounded-xl bg-wisteria text-brand",
              nested ? "size-9" : "size-11",
            )}
          >
            <Folder className={nested ? "size-4" : "size-5"} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
            <span
              data-slot="module-title"
              className="max-w-full font-medium break-words text-foreground"
            >
              {item.title}
            </span>
            <span className="text-sm text-muted-foreground">
              {t("videoCount", { count: item.videoCount })}
            </span>
            {item.topic || item.alwaysIncluded ? (
              <span className="mt-1 flex flex-wrap gap-1.5">
                {item.topic ? <TopicBadge name={item.topic.name} color={item.topic.color} /> : null}
                {item.alwaysIncluded ? (
                  <span className="rounded-full border border-foreground/20 bg-card px-2.5 py-0.5 text-sm text-foreground">
                    {t("alwaysIncluded")}
                  </span>
                ) : null}
              </span>
            ) : null}
          </span>
        </Link>
      </div>
      {children}
    </li>
  );
}
