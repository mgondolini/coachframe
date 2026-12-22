import { describe, expect, it } from "vitest";

import {
  buildLibrary,
  buildModuleContents,
  continueWatching,
  featuredVideo,
  isNewVideo,
  type LibraryVideo,
  nextToWatch,
  nextVideo,
  resumeFrom,
  searchVideos,
  sectionPosition,
  sectionsToWatch,
  submoduleAnchors,
  type VideoItem,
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
    isWelcome: id === "w1",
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
      topic: null,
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

  it("featuredVideo: benvenuto a chi non ha aperto nulla, poi Continua, poi l'ultimo", () => {
    const welcome = { ...library.videos[0]!, id: "w1", isWelcome: true };
    const videos = [welcome, ...library.videos.filter((v) => v.id !== "w1")];
    expect(featuredVideo({ videos, latest: library.latest }, new Map())).toMatchObject({
      kind: "welcome",
      video: { id: "w1" },
    });
    expect(featuredVideo({ videos, latest: library.latest }, views)).toMatchObject({
      kind: "continue",
      video: { id: "r1" },
    });
    const done = new Map([["r1", { completed: true, positionSeconds: 600, updatedAt: "" }]]);
    expect(featuredVideo({ videos, latest: library.latest }, done)?.kind).toBe("latest");
    const noWelcome = videos.map((v) => ({ ...v, isWelcome: false }));
    expect(featuredVideo({ videos: noWelcome, latest: library.latest }, new Map())?.kind).toBe(
      "latest",
    );
  });

  it("resumeFrom: riparte solo da un video iniziato e non finito", () => {
    expect(resumeFrom({ seen: false, positionSeconds: 148 })).toBe(148);
    expect(resumeFrom({ seen: true, positionSeconds: 148 })).toBe(0);
    expect(resumeFrom({ seen: false, positionSeconds: 2 })).toBe(0);
  });
});

describe("pagina del modulo (V-02)", () => {
  const item = (
    id: string,
    moduleId: string,
    position: number,
    state: { seen?: boolean; isNew?: boolean } = {},
  ): VideoItem => ({
    ...video(id, moduleId, position, 1),
    isNew: state.isNew ?? false,
    seen: state.seen ?? false,
    positionSeconds: 0,
    submoduleTitle: null,
    path: [],
  });
  const root = { id: "corso", title: "Corso", description: "" };
  const subs = [
    { id: "s1", title: "Comunicare bene", description: "" },
    { id: "vuoto", title: "Vuoto", description: "" },
    { id: "s2", title: "Scrivere per vendere", description: "" },
  ];

  it("mette i video diretti in Introduzione, poi una sezione per sottomodulo con video", () => {
    const contents = buildModuleContents(root, subs, [
      item("s2a", "s2", 1),
      item("i2", "corso", 2, { isNew: true }),
      item("s1a", "s1", 1, { seen: true }),
      item("i1", "corso", 1, { seen: true }),
      item("altro", "altro-modulo", 1),
    ]);
    expect(
      contents.sections.map((section) => [section.kind, section.index, section.anchor]),
    ).toEqual([
      ["intro", null, "introduzione"],
      ["submodule", 1, "sottomodulo-comunicare-bene"],
      ["submodule", 2, "sottomodulo-scrivere-per-vendere"],
    ]);
    expect(contents.sections[0]?.items.map((video) => [video.id, video.number])).toEqual([
      ["i1", 1],
      ["i2", 2],
    ]);
    // Ogni video una volta sola; quelli di altri moduli restano fuori.
    const ids = contents.sections.flatMap((section) => section.items.map((video) => video.id));
    expect(ids).toEqual(["i1", "i2", "s1a", "s2a"]);
  });

  it("conta i video di ogni sezione e dell'intero modulo", () => {
    const contents = buildModuleContents(root, subs, [
      item("i1", "corso", 1, { seen: true }),
      item("i2", "corso", 2, { isNew: true }),
      item("s1a", "s1", 1, { seen: true }),
      item("s1b", "s1", 2, { isNew: true }),
      item("s2a", "s2", 1, { seen: true }),
    ]);
    expect(contents.counts).toEqual({ videos: 5, newVideos: 2, seen: 3 });
    expect(
      contents.sections.map(({ videos, newVideos, seen }) => ({ videos, newVideos, seen })),
    ).toEqual([
      { videos: 2, newVideos: 1, seen: 1 },
      { videos: 2, newVideos: 1, seen: 1 },
      { videos: 1, newVideos: 0, seen: 1 },
    ]);
  });

  it("il prossimo video è il primo non visto nell'ordine del modulo", () => {
    const none = buildModuleContents(root, subs, [item("i1", "corso", 1), item("s1a", "s1", 1)]);
    expect(none.next?.id).toBe("i1");

    // Visto un video più avanti: si riparte comunque dal primo non visto.
    const skipped = buildModuleContents(root, subs, [
      item("i1", "corso", 1, { seen: true }),
      item("s1a", "s1", 1),
      item("s2a", "s2", 1, { seen: true }),
    ]);
    expect(skipped.next?.id).toBe("s1a");

    const done = buildModuleContents(root, subs, [
      item("i1", "corso", 1, { seen: true }),
      item("s2a", "s2", 1, { seen: true }),
    ]);
    expect(done.next).toBeNull();
    expect(nextToWatch([])).toBeNull();
  });

  it("senza video diretti non c'è l'introduzione", () => {
    const contents = buildModuleContents(root, subs, [item("s2a", "s2", 1)]);
    expect(contents.sections.map((section) => section.anchor)).toEqual([
      "sottomodulo-scrivere-per-vendere",
    ]);
    expect(contents.sections[0]?.index).toBe(1);
  });

  it("Da guardare toglie i video visti e le sezioni completate, e tiene i numeri", () => {
    const contents = buildModuleContents(root, subs, [
      item("i1", "corso", 1, { seen: true }),
      item("i2", "corso", 2),
      item("s1a", "s1", 1, { seen: true }),
    ]);
    const shown = sectionsToWatch(contents.sections);
    expect(shown.map((section) => section.anchor)).toEqual(["introduzione"]);
    expect(shown[0]?.items.map((video) => [video.id, video.number])).toEqual([["i2", 2]]);
    // I conteggi della sezione restano quelli di tutti i suoi video.
    expect(shown[0]?.videos).toBe(2);
  });

  it("posizione del video nella sua sezione", () => {
    const contents = buildModuleContents(root, subs, [
      item("i1", "corso", 1),
      item("i2", "corso", 2),
      item("s1a", "s1", 1),
      item("s1b", "s1", 2),
      item("s1c", "s1", 3),
    ]);
    const intro = sectionPosition(contents.sections, "i2");
    expect(intro && [intro.section.kind, intro.number, intro.total]).toEqual(["intro", 2, 2]);
    const sub = sectionPosition(contents.sections, "s1a");
    expect(sub && [sub.section.title, sub.number, sub.total]).toEqual(["Comunicare bene", 1, 3]);
    expect(sectionPosition(contents.sections, "altro")).toBeNull();
  });

  it("ancore dei sottomoduli: senza accenti, uniche, con un numero se il titolo è vuoto", () => {
    const anchors = submoduleAnchors([
      { id: "a", title: "Perché vendere?" },
      { id: "b", title: "Perché vendere" },
      { id: "c", title: "!!!" },
      { id: "d", title: "Introduzione" },
    ]);
    expect([...anchors.values()]).toEqual([
      "sottomodulo-perche-vendere",
      "sottomodulo-perche-vendere-2",
      "sottomodulo-3",
      "sottomodulo-introduzione",
    ]);
  });
});
