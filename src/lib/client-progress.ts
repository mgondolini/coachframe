/**
 * Moduli e avanzamento di un cliente (A-06). Si contano solo i video pubblicati, quelli che
 * il cliente può vedere; "visto" vuol dire completato. Bloccare un modulo non cancella
 * l'avanzamento (A-07): i video visti restano e tornano nel conto se lo si sblocca.
 */

import type { ModuleNode } from "./modules";

export type ProgressVideo = { id: string; moduleId: string; title: string; published: boolean };
export type ProgressView = { videoId: string; completed: boolean; updatedAt: string };

export type Progress = { seen: number; total: number };

export type ClientSubmodule = { id: string; title: string; progress: Progress };

export type ClientModule = {
  id: string;
  title: string;
  alwaysIncluded: boolean;
  /** Visibile al cliente: sbloccato o "Sempre incluso". */
  open: boolean;
  unlockedAt: string | null;
  /** Video del modulo e dei suoi sottomoduli. */
  progress: Progress;
  children: ClientSubmodule[];
};

export type ClientModulesOverview = {
  modules: ClientModule[];
  openCount: number;
  /** Video visti nei moduli aperti. */
  seen: Progress;
  lastVideo: { title: string; at: string } | null;
  /** Moduli che "Sblocca tutti" sbloccherebbe. */
  lockedCount: number;
};

/** Percentuale intera, oppure null se non ci sono video. */
export function percent({ seen, total }: Progress): number | null {
  return total > 0 ? Math.round((seen / total) * 100) : null;
}

export function buildClientModules(
  tree: ModuleNode[],
  videos: ProgressVideo[],
  access: ReadonlyMap<string, string>,
  views: ProgressView[],
): ClientModulesOverview {
  const completed = new Set(views.filter((view) => view.completed).map((view) => view.videoId));
  const byModule = new Map<string, Progress>();
  for (const video of videos) {
    if (!video.published) continue;
    const progress = byModule.get(video.moduleId) ?? { seen: 0, total: 0 };
    progress.total += 1;
    if (completed.has(video.id)) progress.seen += 1;
    byModule.set(video.moduleId, progress);
  }
  const progressOf = (id: string): Progress => ({ ...(byModule.get(id) ?? { seen: 0, total: 0 }) });

  const modules = tree.map((root): ClientModule => {
    const children = root.children.map((child) => ({
      id: child.id,
      title: child.title,
      progress: progressOf(child.id),
    }));
    const progress = children.reduce(
      (sum, child) => ({
        seen: sum.seen + child.progress.seen,
        total: sum.total + child.progress.total,
      }),
      progressOf(root.id),
    );
    const unlockedAt = access.get(root.id) ?? null;
    return {
      id: root.id,
      title: root.title,
      alwaysIncluded: root.alwaysIncluded,
      open: root.alwaysIncluded || unlockedAt !== null,
      unlockedAt: root.alwaysIncluded ? null : unlockedAt,
      progress,
      children,
    };
  });

  const open = modules.filter((module) => module.open);
  const titles = new Map(videos.map((video) => [video.id, video.title]));
  const last = views
    .filter((view) => titles.has(view.videoId))
    .reduce<ProgressView | null>(
      (latest, view) => (!latest || view.updatedAt > latest.updatedAt ? view : latest),
      null,
    );

  return {
    modules,
    openCount: open.length,
    seen: open.reduce(
      (sum, module) => ({
        seen: sum.seen + module.progress.seen,
        total: sum.total + module.progress.total,
      }),
      { seen: 0, total: 0 },
    ),
    lastVideo: last ? { title: titles.get(last.videoId) ?? "", at: last.updatedAt } : null,
    lockedCount: modules.filter((module) => !module.open).length,
  };
}
