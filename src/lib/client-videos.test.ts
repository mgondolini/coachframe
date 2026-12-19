import { describe, expect, it } from "vitest";

import {
  buildLibrary,
  continueWatching,
  isNewVideo,
  type LibraryVideo,
  newVideos,
  nextVideo,
  resumeFrom,
  searchVideos,
  splitNoteLinks,
  videosOfModule,
  type VideoView,
} from "./client-videos";
import { buildModuleTree, type ModuleRow } from "./modules";

const now = new Date("2026-12-16T12:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

function row(id: string, parentId: string | null, position: number, alwaysIncluded = false) {
  return {
    id,
    parentId,
    title: id,
    description: `${id}…`,
    alwaysIncluded,
    position,
  } satisfies ModuleRow;
}

const tree = buildModuleTree([
  row("benvenuto", null, 1, true),
  row("alimentazione", null, 2),
  row("basi", "alimentazione", 1),
  row("ricette", "alimentazione", 2),
  row("mindset", null, 3),
]);

function video(id: string, moduleId: string, position: number, age: number): LibraryVideo {
  return {
    id,
    moduleId,
    title: `Video ${id}`,
    youtubeId: `${id}xxxxxxxxxx`.slice(0, 11),
    durationSeconds: 600,
    publishedAt: daysAgo(age),
    position,
  };
}

const videos = [
  video("w1", "benvenuto", 1, 30),
  video("a1", "alimentazione", 1, 20),
  video("r2", "ricette", 2, 1),
  video("r1", "ricette", 1, 3),
  video("b1", "basi", 1, 40),
];
const views = new Map<string, VideoView>([
  ["w1", { completed: true, positionSeconds: 600, updatedAt: daysAgo(10) }],
  ["r1", { completed: false, positionSeconds: 148, updatedAt: daysAgo(1) }],
  ["b1", { completed: false, positionSeconds: 30, updatedAt: daysAgo(2) }],
]);
const library = buildLibrary({ tree, unlocked: new Set(["alimentazione"]), videos, views, now });

describe("buildLibrary", () => {
  it("non dà conteggi né sottomoduli ai moduli bloccati", () => {
    expect(library.modules[2]).toEqual({
      open: false,
      id: "mindset",
      title: "mindset",
      description: "mindset…",
    });
  });

  it("conta video, nuovi e visti di modulo e sottomoduli", () => {
    const food = library.modules[1];
    expect(food).toMatchObject({ open: true, videos: 4, newVideos: 1, seen: 0 });
    if (!food?.open) throw new Error("modulo chiuso");
    expect(food.children.map((c) => [c.id, c.videos, c.newVideos])).toEqual([
      ["basi", 1, 0],
      ["ricette", 2, 1],
    ]);
    expect(library.modules[0]).toMatchObject({ open: true, videos: 1, seen: 1 });
  });

  it("mette i video nell'ordine della coach e sceglie l'ultimo aggiunto", () => {
    expect(library.videos.map((v) => v.id)).toEqual(["w1", "a1", "b1", "r1", "r2"]);
    expect(library.latest?.id).toBe("r2");
    expect(library.videos.find((v) => v.id === "r1")?.path).toEqual(["alimentazione", "ricette"]);
  });
});

describe("isNewVideo", () => {
  it("vale per 14 giorni o fino all'apertura", () => {
    expect(isNewVideo(daysAgo(13), false, now)).toBe(true);
    expect(isNewVideo(daysAgo(15), false, now)).toBe(false);
    expect(isNewVideo(daysAgo(1), true, now)).toBe(false);
  });
});

describe("elenchi", () => {
  it("videosOfModule: per un sottomodulo solo i suoi", () => {
    expect(videosOfModule(library.videos, "ricette", tree).map((v) => v.id)).toEqual(["r1", "r2"]);
  });

  it("nextVideo: il successivo nell'elenco, o nessuno alla fine", () => {
    const list = videosOfModule(library.videos, "ricette", tree);
    expect(nextVideo(list, "r1")?.id).toBe("r2");
    expect(nextVideo(list, "r2")).toBeNull();
  });

  it("searchVideos: senza maiuscole né accenti, tutte le parole", () => {
    const items = library.videos.map((v) =>
      v.id === "a1" ? { ...v, title: "Proteine: quànte" } : v,
    );
    expect(searchVideos(items, "QUANTE prot").map((v) => v.id)).toEqual(["a1"]);
    expect(searchVideos(items, "  ")).toEqual([]);
  });

  it("continueWatching: l'ultimo iniziato e non finito", () => {
    expect(continueWatching(library.videos, views)?.id).toBe("r1");
  });

  it("newVideos: i nuovi, dal più recente", () => {
    expect(newVideos(library.videos).map((v) => v.id)).toEqual(["r2"]);
  });

  it("resumeFrom: riparte solo da un video iniziato e non finito", () => {
    expect(resumeFrom({ seen: false, positionSeconds: 148 })).toBe(148);
    expect(resumeFrom({ seen: true, positionSeconds: 148 })).toBe(0);
    expect(resumeFrom({ seen: false, positionSeconds: 2 })).toBe(0);
  });
});

describe("splitNoteLinks", () => {
  it("rende cliccabili i link senza la punteggiatura finale", () => {
    expect(splitNoteLinks("Vedi https://esempio.it/a?b=1. Poi http://x.it")).toEqual([
      { type: "text", text: "Vedi " },
      { type: "link", href: "https://esempio.it/a?b=1" },
      { type: "text", text: ". Poi " },
      { type: "link", href: "http://x.it" },
    ]);
  });

  it("lascia il testo com'è senza link e ignora javascript:", () => {
    expect(splitNoteLinks("javascript:alert(1)")).toEqual([
      { type: "text", text: "javascript:alert(1)" },
    ]);
  });
});
