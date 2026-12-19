import { describe, expect, it } from "vitest";

import {
  buildModuleTree,
  canDeleteModule,
  findModule,
  type ModuleRow,
  moduleOptions,
  moveId,
  totalVideos,
} from "./modules";

function row(id: string, parentId: string | null, position: number): ModuleRow {
  return { id, parentId, title: id, description: "", alwaysIncluded: false, position };
}

const rows = [
  row("b", null, 2),
  row("a", null, 1),
  row("a2", "a", 2),
  row("a1", "a", 1),
  row("orfano", "manca", 1),
];
const counts = new Map([
  ["a", 2],
  ["a1", 3],
]);

describe("buildModuleTree", () => {
  const tree = buildModuleTree(rows, counts);

  it("ordina moduli e sottomoduli per posizione e ignora gli orfani", () => {
    expect(tree.map((node) => node.id)).toEqual(["a", "b"]);
    expect(tree[0]?.children.map((child) => child.id)).toEqual(["a1", "a2"]);
  });

  it("conta i video del modulo e del totale con i sottomoduli", () => {
    expect(tree[0]?.videoCount).toBe(2);
    expect(totalVideos(tree[0]!)).toBe(5);
    expect(totalVideos(tree[1]!)).toBe(0);
  });

  it("elimina solo i moduli senza video né sottomoduli", () => {
    expect(canDeleteModule(tree[0]!)).toBe(false);
    expect(canDeleteModule(tree[1]!)).toBe(true);
    expect(canDeleteModule(tree[0]!.children[0]!)).toBe(false);
    expect(canDeleteModule(tree[0]!.children[1]!)).toBe(true);
  });

  it("elenca le opzioni con il genitore e trova un sottomodulo", () => {
    expect(moduleOptions(tree).map((option) => [option.id, option.parentTitle])).toEqual([
      ["a", null],
      ["a1", "a"],
      ["a2", "a"],
      ["b", null],
    ]);
    expect(findModule(tree, "a2")?.parent?.id).toBe("a");
    expect(findModule(tree, "b")?.parent).toBeNull();
    expect(findModule(tree, "x")).toBeNull();
  });
});

describe("moveId", () => {
  it("sposta un elemento al posto di un altro", () => {
    expect(moveId(["a", "b", "c"], "a", "c")).toEqual(["b", "c", "a"]);
    expect(moveId(["a", "b", "c"], "c", "a")).toEqual(["c", "a", "b"]);
    expect(moveId(["a", "b"], "a", "x")).toEqual(["a", "b"]);
  });
});
