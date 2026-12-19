"use client";

import { closestCenter, DndContext } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Link from "next/link";
import { useTranslations } from "next-intl";

import type { ModuleNode } from "@/lib/modules";
import { cn } from "@/lib/utils";
import { reorderModulesAction } from "@/server/actions/modules.actions";

import { DragHandle } from "./drag-handle";
import { useSortableList } from "./use-sortable-list";

type TreeModule = { id: string; title: string; videoCount: number };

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
        <ul className={cn("flex flex-col gap-1", nested && "mt-1 ml-6 border-l pl-2")}>
          {list.sorted.map((item) => (
            <SortableModule
              key={item.id}
              item={item}
              selected={item.id === selectedId}
              disabled={list.pending}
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
  children,
}: {
  item: TreeModule;
  selected: boolean;
  disabled: boolean;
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
            "flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3 text-base outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
            selected && "bg-brand font-semibold text-brand-foreground hover:bg-brand/90",
          )}
        >
          <span className="truncate">{item.title}</span>
          <span
            className={cn(
              "shrink-0 rounded-full px-2 text-sm",
              selected ? "bg-brand-foreground/20" : "bg-secondary text-secondary-foreground",
            )}
          >
            <span aria-hidden>{item.videoCount}</span>
            <span className="sr-only">{t("videoCount", { count: item.videoCount })}</span>
          </span>
        </Link>
      </div>
      {children}
    </li>
  );
}
