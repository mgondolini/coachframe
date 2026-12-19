import { describe, expect, it } from "vitest";

import {
  buildClientModules,
  percent,
  type ProgressVideo,
  type ProgressView,
} from "./client-progress";
import { buildModuleTree, type ModuleRow } from "./modules";

function row(id: string, parentId: string | null, position: number, alwaysIncluded = false) {
  return { id, parentId, title: id, description: "", alwaysIncluded, position } satisfies ModuleRow;
}

const tree = buildModuleTree([
  row("benvenuto", null, 1, true),
  row("alimentazione", null, 2),
  row("basi", "alimentazione", 1),
  row("spesa", "alimentazione", 2),
  row("mindset", null, 3),
]);

function video(id: string, moduleId: string, published = true): ProgressVideo {
  return { id, moduleId, title: `Video ${id}`, published };
}

const videos = [
  video("w1", "benvenuto"),
  video("a0", "alimentazione"),
  video("b1", "basi"),
  video("b2", "basi"),
  video("s1", "spesa"),
  video("s2", "spesa", false),
  video("m1", "mindset"),
];

function view(videoId: string, completed: boolean, updatedAt: string): ProgressView {
  return { videoId, completed, updatedAt };
}

describe("buildClientModules", () => {
  const views = [
    view("w1", true, "2026-12-01T10:00:00+00:00"),
    view("b1", true, "2026-12-03T10:00:00+00:00"),
    view("s1", false, "2026-12-05T10:00:00+00:00"),
    view("m1", true, "2026-12-02T10:00:00+00:00"),
  ];
  const access = new Map([["alimentazione", "2026-11-20T09:00:00+00:00"]]);
  const overview = buildClientModules(tree, videos, access, views);

  it("segna aperti i moduli sbloccati e quelli sempre inclusi", () => {
    expect(overview.modules.map((m) => [m.id, m.open])).toEqual([
      ["benvenuto", true],
      ["alimentazione", true],
      ["mindset", false],
    ]);
    expect(overview.openCount).toBe(2);
    expect(overview.lockedCount).toBe(1);
  });

  it("dà la data di sblocco solo ai moduli sbloccati a mano", () => {
    expect(overview.modules[0]?.unlockedAt).toBeNull();
    expect(overview.modules[1]?.unlockedAt).toBe("2026-11-20T09:00:00+00:00");
  });

  it("conta i video pubblicati del modulo e dei sottomoduli, senza bozze", () => {
    const alimentazione = overview.modules[1];
    expect(alimentazione?.progress).toEqual({ seen: 1, total: 4 });
    expect(alimentazione?.children.map((c) => [c.id, c.progress])).toEqual([
      ["basi", { seen: 1, total: 2 }],
      ["spesa", { seen: 0, total: 1 }],
    ]);
  });

  it("conta i video visti solo nei moduli aperti, ma conserva l'avanzamento dei bloccati", () => {
    expect(overview.seen).toEqual({ seen: 2, total: 5 });
    expect(overview.modules[2]?.progress).toEqual({ seen: 1, total: 1 });
  });

  it("prende come ultimo video quello aperto più di recente", () => {
    expect(overview.lastVideo).toEqual({ title: "Video s1", at: "2026-12-05T10:00:00+00:00" });
  });

  it("senza aperture non ha un ultimo video", () => {
    expect(buildClientModules(tree, videos, new Map(), []).lastVideo).toBeNull();
  });
});

describe("percent", () => {
  it("arrotonda e restituisce null senza video", () => {
    expect(percent({ seen: 1, total: 3 })).toBe(33);
    expect(percent({ seen: 0, total: 0 })).toBeNull();
  });
});
