import { describe, expect, it } from "vitest";

import { findTopicBySlug, nextCursor, topicSlug } from "./board";

describe("topicSlug", () => {
  it("toglie accenti, maiuscole e spazi", () => {
    expect(topicSlug("Marketing")).toBe("marketing");
    expect(topicSlug("Personal branding")).toBe("personal-branding");
    expect(topicSlug("  Città & Più! ")).toBe("citta-piu");
  });
});

describe("findTopicBySlug", () => {
  const topics = [{ name: "Marketing" }, { name: "Vendite" }];

  it("trova il tema dall'indirizzo", () => {
    expect(findTopicBySlug(topics, "vendite")).toEqual({ name: "Vendite" });
  });

  it("senza filtro o con un tema che non c'è restituisce undefined", () => {
    expect(findTopicBySlug(topics, undefined)).toBeUndefined();
    expect(findTopicBySlug(topics, "sonno")).toBeUndefined();
  });
});

describe("nextCursor", () => {
  const post = (id: string) => ({ id, createdAt: `2026-12-20T10:00:0${id}Z` });

  it("con una pagina piena restituisce l'ultimo post", () => {
    expect(nextCursor([post("1"), post("2")], 2)).toEqual({
      id: "2",
      createdAt: "2026-12-20T10:00:02Z",
    });
  });

  it("con una pagina non piena non c'è altro da caricare", () => {
    expect(nextCursor([post("1")], 2)).toBeNull();
    expect(nextCursor([], 2)).toBeNull();
  });
});
