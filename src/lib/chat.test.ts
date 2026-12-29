import { describe, expect, it } from "vitest";

import {
  attachmentPath,
  continuesPrevious,
  excerptAround,
  isImageType,
  lastReadMessageId,
  mergeMessages,
  relativeDay,
  romeDay,
} from "./chat";

describe("attachmentPath", () => {
  it("mette il file nella cartella della conversazione e di chi scrive", () => {
    expect(attachmentPath("c1", "u1", "f1", "application/pdf")).toBe("c1/u1/f1.pdf");
    expect(attachmentPath("c1", "u1", "f1", "image/jpeg")).toBe("c1/u1/f1.jpg");
  });
});

describe("isImageType", () => {
  it("riconosce le immagini", () => {
    expect(isImageType("image/png")).toBe(true);
    expect(isImageType("application/pdf")).toBe(false);
  });
});

describe("romeDay e relativeDay", () => {
  it("usa il giorno di Roma, non quello UTC", () => {
    expect(romeDay("2026-12-20T23:30:00Z")).toBe("2026-12-21");
  });

  it("distingue oggi, ieri e gli altri giorni", () => {
    const now = new Date("2026-12-20T12:00:00Z");
    expect(relativeDay("2026-12-20T08:00:00Z", now)).toBe("today");
    expect(relativeDay("2026-12-19T08:00:00Z", now)).toBe("yesterday");
    expect(relativeDay("2026-12-10T08:00:00Z", now)).toBe("other");
  });
});

describe("mergeMessages", () => {
  it("unisce senza doppioni, in ordine di tempo", () => {
    const a = { id: "a", createdAt: "2026-12-20T10:00:00Z" };
    const b = { id: "b", createdAt: "2026-12-20T10:01:00.000+00:00" };
    const c = { id: "c", createdAt: "2026-12-20T09:00:00Z" };
    expect(mergeMessages([a, b], [b, c]).map((m) => m.id)).toEqual(["c", "a", "b"]);
  });
});

describe("excerptAround", () => {
  it("mostra il testo intorno alla parola cercata", () => {
    const body = `${"a".repeat(100)} listino ${"b".repeat(100)}`;
    const excerpt = excerptAround(body, "LISTINO", 10);
    expect(excerpt).toBe(`…${"a".repeat(9)} listino ${"b".repeat(9)}…`);
  });

  it("un messaggio corto resta intero", () => {
    expect(excerptAround("Ciao,\n come va?", "va")).toBe("Ciao, come va?");
  });
});

describe("lastReadMessageId", () => {
  const messages = [
    { id: "a", createdAt: "2026-12-20T10:00:00Z", mine: true },
    { id: "b", createdAt: "2026-12-20T10:01:00Z", mine: false },
    { id: "c", createdAt: "2026-12-20T10:02:00Z", mine: true },
  ];

  it("indica l'ultimo proprio messaggio già letto", () => {
    expect(lastReadMessageId(messages, "2026-12-20T10:01:30Z")).toBe("a");
    expect(lastReadMessageId(messages, "2026-12-20T10:05:00Z")).toBe("c");
  });

  it("null se l'altra persona non ha ancora letto", () => {
    expect(lastReadMessageId(messages, "2026-12-20T09:00:00Z")).toBeNull();
    expect(lastReadMessageId(messages, null)).toBeNull();
  });
});

describe("continuesPrevious", () => {
  const at = (createdAt: string, id: string | null) => ({ createdAt, sender: { id } });

  it("unisce i messaggi consecutivi della stessa persona nello stesso giorno", () => {
    expect(
      continuesPrevious(at("2026-12-29T10:00:00Z", "a"), at("2026-12-29T10:01:00Z", "a")),
    ).toBe(true);
  });

  it("non unisce persone diverse, anche con lo stesso nome", () => {
    expect(
      continuesPrevious(at("2026-12-29T10:00:00Z", "a"), at("2026-12-29T10:01:00Z", "b")),
    ).toBe(false);
  });

  it("non unisce il primo messaggio, un account cancellato o un nuovo giorno a Roma", () => {
    expect(continuesPrevious(undefined, at("2026-12-29T10:00:00Z", "a"))).toBe(false);
    expect(
      continuesPrevious(at("2026-12-29T10:00:00Z", null), at("2026-12-29T10:01:00Z", null)),
    ).toBe(false);
    // 22:59 e 23:01 UTC sono il 29 e il 30 dicembre a Roma.
    expect(
      continuesPrevious(at("2026-12-29T22:59:00Z", "a"), at("2026-12-29T23:01:00Z", "a")),
    ).toBe(false);
  });
});
