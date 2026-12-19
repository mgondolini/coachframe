/**
 * Area Video del cliente (V-01…V-08, H-01). Riceve solo i video che il database lascia
 * vedere al cliente (pubblicati e nei moduli aperti): dei moduli bloccati qui arrivano
 * soltanto nome e descrizione.
 */

import type { ModuleNode } from "./modules";

/** Il badge "Nuovo" resta per 14 giorni o finché il cliente non apre il video (V-05). */
export const NEW_VIDEO_DAYS = 14;
/** "Nuovi video" in Home. */
export const HOME_NEW_VIDEOS = 3;

export type LibraryVideo = {
  id: string;
  moduleId: string;
  title: string;
  youtubeId: string;
  durationSeconds: number | null;
  publishedAt: string;
  position: number;
};

export type VideoView = { completed: boolean; positionSeconds: number; updatedAt: string };

export type VideoItem = LibraryVideo & {
  isNew: boolean;
  seen: boolean;
  positionSeconds: number;
  /** Nome del sottomodulo, quando il video è in un sottomodulo (es. "Ricette veloci"). */
  submoduleTitle: string | null;
  /** Percorso "Modulo › Sottomodulo". */
  path: string[];
};

export type Counts = { videos: number; newVideos: number; seen: number };

export type LibrarySubmodule = { id: string; title: string; description: string } & Counts;

export type LibraryModule =
  | ({
      open: true;
      id: string;
      title: string;
      description: string;
      children: LibrarySubmodule[];
    } & Counts)
  | { open: false; id: string; title: string; description: string };

export type Library = {
  modules: LibraryModule[];
  videos: VideoItem[];
  /** "Ultimo aggiunto" (V-01). */
  latest: VideoItem | null;
};

export function isNewVideo(publishedAt: string, opened: boolean, now: Date): boolean {
  if (opened) return false;
  return now.getTime() - new Date(publishedAt).getTime() < NEW_VIDEO_DAYS * 24 * 60 * 60 * 1000;
}

function countOf(items: VideoItem[]): Counts {
  return {
    videos: items.length,
    newVideos: items.filter((video) => video.isNew).length,
    seen: items.filter((video) => video.seen).length,
  };
}

/**
 * Moduli con i loro conteggi e tutti i video visibili, già nell'ordine della coach:
 * modulo, poi i video del modulo, poi quelli dei sottomoduli.
 */
export function buildLibrary(input: {
  tree: ModuleNode[];
  /** Moduli principali sbloccati per il cliente. */
  unlocked: ReadonlySet<string>;
  videos: LibraryVideo[];
  views: ReadonlyMap<string, VideoView>;
  now: Date;
}): Library {
  const { tree, unlocked, views, now } = input;
  const byModule = new Map<string, LibraryVideo[]>();
  for (const video of [...input.videos].sort((a, b) => a.position - b.position)) {
    byModule.set(video.moduleId, [...(byModule.get(video.moduleId) ?? []), video]);
  }

  const all: VideoItem[] = [];
  const modules = tree.map((root): LibraryModule => {
    const open = root.alwaysIncluded || unlocked.has(root.id);
    if (!open) {
      return { open: false, id: root.id, title: root.title, description: root.description };
    }
    const item = (video: LibraryVideo, sub: { title: string } | null): VideoItem => {
      const view = views.get(video.id);
      return {
        ...video,
        isNew: isNewVideo(video.publishedAt, !!view, now),
        seen: view?.completed ?? false,
        positionSeconds: view?.positionSeconds ?? 0,
        submoduleTitle: sub?.title ?? null,
        path: sub ? [root.title, sub.title] : [root.title],
      };
    };
    const own = (byModule.get(root.id) ?? []).map((video) => item(video, null));
    const children = root.children.map((child) => {
      const items = (byModule.get(child.id) ?? []).map((video) => item(video, child));
      all.push(...items);
      return {
        submodule: {
          id: child.id,
          title: child.title,
          description: child.description,
          ...countOf(items),
        },
        items,
      };
    });
    all.push(...own);
    const moduleVideos = [...own, ...children.flatMap((child) => child.items)];
    return {
      open: true,
      id: root.id,
      title: root.title,
      description: root.description,
      children: children.map((child) => child.submodule),
      ...countOf(moduleVideos),
    };
  });

  const ordered = modules.flatMap((module) =>
    module.open ? videosOfModule(all, module.id, tree) : [],
  );
  const latest = ordered.reduce<VideoItem | null>(
    (best, video) => (!best || video.publishedAt > best.publishedAt ? video : best),
    null,
  );
  return { modules, videos: ordered, latest };
}

/** Video di un modulo: i suoi, poi quelli dei sottomoduli (per un sottomodulo solo i suoi). */
export function videosOfModule(
  videos: VideoItem[],
  moduleId: string,
  tree: ModuleNode[],
): VideoItem[] {
  const root = tree.find((node) => node.id === moduleId);
  const ids = root ? [root.id, ...root.children.map((child) => child.id)] : [moduleId];
  return ids.flatMap((id) =>
    videos.filter((video) => video.moduleId === id).sort((a, b) => a.position - b.position),
  );
}

/** Video dopo quello indicato nello stesso elenco, se c'è. */
export function nextVideo(list: VideoItem[], videoId: string): VideoItem | null {
  const index = list.findIndex((video) => video.id === videoId);
  return index >= 0 ? (list[index + 1] ?? null) : null;
}

/** Ricerca per titolo (V-08): senza differenze di maiuscole e accenti. */
export function searchVideos(videos: VideoItem[], query: string): VideoItem[] {
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return videos.filter((video) => {
    const title = normalize(video.title);
    return words.every((word) => title.includes(word));
  });
}

/** "Continua a guardare" (H-01): l'ultimo video iniziato e non finito. */
export function continueWatching(
  videos: VideoItem[],
  views: ReadonlyMap<string, VideoView>,
): VideoItem | null {
  return videos
    .filter((video) => {
      const view = views.get(video.id);
      return view && !view.completed && view.positionSeconds > 0;
    })
    .reduce<VideoItem | null>((best, video) => {
      if (!best) return video;
      return (views.get(video.id)?.updatedAt ?? "") > (views.get(best.id)?.updatedAt ?? "")
        ? video
        : best;
    }, null);
}

/** "Nuovi video" (H-01): i più recenti con il badge "Nuovo". */
export function newVideos(videos: VideoItem[], limit = HOME_NEW_VIDEOS): VideoItem[] {
  return videos
    .filter((video) => video.isNew)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, limit);
}

/** Punto da cui ripartire: niente per un video finito o appena iniziato. */
export function resumeFrom(video: { seen: boolean; positionSeconds: number }): number {
  return !video.seen && video.positionSeconds >= 5 ? video.positionSeconds : 0;
}

export type NotePart = { type: "text"; text: string } | { type: "link"; href: string };

/** Nota della coach: testo con i link http e https resi cliccabili. */
export function splitNoteLinks(note: string): NotePart[] {
  const parts: NotePart[] = [];
  let last = 0;
  for (const match of note.matchAll(/https?:\/\/[^\s<>"]+/g)) {
    // La punteggiatura finale non fa parte del link (es. "vedi https://x.it.").
    const href = match[0].replace(/[.,;:!?)\]]+$/, "");
    const start = match.index;
    if (start > last) parts.push({ type: "text", text: note.slice(last, start) });
    parts.push({ type: "link", href });
    last = start + href.length;
  }
  if (last < note.length) parts.push({ type: "text", text: note.slice(last) });
  return parts;
}
