/**
 * Area Video del cliente (V-01…V-08). Riceve solo i video che il database lascia
 * vedere al cliente (pubblicati e nei moduli aperti): dei moduli bloccati qui arrivano
 * soltanto nome e descrizione.
 */

import type { ModuleNode } from "./modules";

/** Il badge "Nuovo" resta per 14 giorni o finché il cliente non apre il video (V-05). */
export const NEW_VIDEO_DAYS = 14;

export type LibraryVideo = {
  id: string;
  moduleId: string;
  title: string;
  youtubeId: string;
  durationSeconds: number | null;
  publishedAt: string;
  position: number;
  /** Video di benvenuto: proposto a chi non ha ancora aperto nessun video. */
  isWelcome: boolean;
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

/** Tema del modulo principale, che vale anche per i suoi sottomoduli e video. */
export type LibraryTopic = { id: string; name: string; color: string };

export type LibraryModule =
  | ({
      open: true;
      id: string;
      title: string;
      description: string;
      topic: LibraryTopic | null;
      children: LibrarySubmodule[];
    } & Counts)
  | { open: false; id: string; title: string; description: string; topic: LibraryTopic | null };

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
    const topic = root.topic
      ? { id: root.topic.id, name: root.topic.name, color: root.topic.color }
      : null;
    if (!open) {
      return { open: false, id: root.id, title: root.title, description: root.description, topic };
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
      topic,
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

/** "Continua a guardare": l'ultimo video iniziato e non finito. */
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

export type FeaturedVideo = { kind: "welcome" | "continue" | "latest"; video: VideoItem };

/**
 * Card in cima alla pagina Video (V-01): il video di benvenuto a chi non ne ha ancora aperto
 * nessuno, poi l'ultimo iniziato e non finito, altrimenti l'ultimo aggiunto.
 */
export function featuredVideo(
  library: Pick<Library, "videos" | "latest">,
  views: ReadonlyMap<string, VideoView>,
): FeaturedVideo | null {
  const welcome = views.size === 0 ? library.videos.find((video) => video.isWelcome) : undefined;
  if (welcome) return { kind: "welcome", video: welcome };
  const resume = continueWatching(library.videos, views);
  if (resume) return { kind: "continue", video: resume };
  return library.latest ? { kind: "latest", video: library.latest } : null;
}

/** Punto da cui ripartire: niente per un video finito o appena iniziato. */
export function resumeFrom(video: { seen: boolean; positionSeconds: number }): number {
  return !video.seen && video.positionSeconds >= 5 ? video.positionSeconds : 0;
}

// ---------------------------------------------------------------------------
// Pagina del modulo (V-02): i video diretti in "Introduzione", poi una sezione per
// sottomodulo. Ogni video sta in una sola sezione, nell'ordine scelto dall'admin.
// ---------------------------------------------------------------------------

/** Video in una sezione, con il suo numero d'ordine nella sezione (1, 2…). */
export type SectionVideo = VideoItem & { number: number };

export type ModuleSection = Counts & {
  /** Id del modulo o del sottomodulo da cui vengono i video. */
  moduleId: string;
  kind: "intro" | "submodule";
  /** Numero del sottomodulo tra quelli mostrati (1, 2…); null per l'introduzione. */
  index: number | null;
  /** Ancora nell'indirizzo, es. "sottomodulo-comunicare-bene". */
  anchor: string;
  title: string;
  description: string;
  items: SectionVideo[];
};

export type ModuleContents = {
  sections: ModuleSection[];
  /** Intero modulo: video diretti più quelli dei sottomoduli. */
  counts: Counts;
  /** Primo video non visto nell'ordine del modulo; null se li ha visti tutti. */
  next: SectionVideo | null;
};

/** Ancora dell'introduzione. */
export const INTRO_ANCHOR = "introduzione";
const SUBMODULE_ANCHOR = "sottomodulo";

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Ancore dei sottomoduli, nell'ordine dato: "sottomodulo-<titolo>", con un numero in fondo
 * se due titoli danno la stessa ancora.
 */
export function submoduleAnchors(
  submodules: readonly { id: string; title: string }[],
): Map<string, string> {
  const taken = new Set<string>([INTRO_ANCHOR]);
  const anchors = new Map<string, string>();
  submodules.forEach((submodule, index) => {
    const slug = slugify(submodule.title);
    const base = slug ? `${SUBMODULE_ANCHOR}-${slug}` : `${SUBMODULE_ANCHOR}-${index + 1}`;
    let anchor = base;
    for (let n = 2; taken.has(anchor); n++) anchor = `${base}-${n}`;
    taken.add(anchor);
    anchors.set(submodule.id, anchor);
  });
  return anchors;
}

/** Primo video non visto nell'ordine delle sezioni. */
export function nextToWatch<T extends { seen: boolean }>(
  sections: readonly { items: T[] }[],
): T | null {
  for (const section of sections) {
    const video = section.items.find((item) => !item.seen);
    if (video) return video;
  }
  return null;
}

/**
 * Sezioni della pagina di un modulo principale. I video arrivano già filtrati dalla RLS;
 * un sottomodulo senza video visibili non ha sezione.
 */
export function buildModuleContents(
  root: { id: string; title: string; description: string },
  submodules: readonly { id: string; title: string; description: string }[],
  videos: readonly VideoItem[],
): ModuleContents {
  const of = (moduleId: string): SectionVideo[] =>
    videos
      .filter((video) => video.moduleId === moduleId)
      .sort((a, b) => a.position - b.position)
      .map((video, index) => ({ ...video, number: index + 1 }));
  const anchors = submoduleAnchors(submodules);
  const sections: ModuleSection[] = [];

  const intro = of(root.id);
  if (intro.length) {
    sections.push({
      moduleId: root.id,
      kind: "intro",
      index: null,
      anchor: INTRO_ANCHOR,
      title: root.title,
      description: "",
      items: intro,
      ...countOf(intro),
    });
  }
  let index = 0;
  for (const submodule of submodules) {
    const items = of(submodule.id);
    if (!items.length) continue;
    index += 1;
    sections.push({
      moduleId: submodule.id,
      kind: "submodule",
      index,
      anchor: anchors.get(submodule.id) ?? `${SUBMODULE_ANCHOR}-${index}`,
      title: submodule.title,
      description: submodule.description,
      items,
      ...countOf(items),
    });
  }

  return {
    sections,
    counts: countOf(sections.flatMap((section) => section.items)),
    next: nextToWatch(sections),
  };
}

/** Filtro "Da guardare": solo i video non visti, e solo le sezioni che ne hanno ancora. */
export function sectionsToWatch(sections: readonly ModuleSection[]): ModuleSection[] {
  return sections
    .map((section) => ({ ...section, items: section.items.filter((video) => !video.seen) }))
    .filter((section) => section.items.length > 0);
}

/** Sezione del video nella pagina del modulo e sua posizione ("video 2 di 2"). */
export function sectionPosition(
  sections: readonly ModuleSection[],
  videoId: string,
): { section: ModuleSection; number: number; total: number } | null {
  for (const section of sections) {
    const video = section.items.find((item) => item.id === videoId);
    if (video) return { section, number: video.number, total: section.items.length };
  }
  return null;
}
