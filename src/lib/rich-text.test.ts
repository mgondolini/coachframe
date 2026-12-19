import { describe, expect, it } from "vitest";

import { isEmptyDoc, normalizeLinkHref, plainTextLength, richDocSchema } from "./rich-text";

const link = (href: string) => ({
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text: "qui", marks: [{ type: "link", attrs: { href } }] }],
    },
  ],
});

/** Documento come lo produce Tiptap, con gli attributi che non si salvano. */
const tiptap = {
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 2, textAlign: null },
      content: [{ type: "text", text: "Ricetta" }],
    },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Usa lo ", marks: [{ type: "bold" }] },
        { type: "hardBreak" },
        {
          type: "text",
          text: "skyr",
          marks: [
            { type: "italic" },
            {
              type: "link",
              attrs: { href: "https://esempio.it", target: "_self", rel: "x", class: "y" },
            },
          ],
        },
      ],
    },
    {
      type: "orderedList",
      attrs: { start: 1, type: null },
      content: [
        {
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "uno", marks: [{ type: "strike" }] }],
            },
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [{ type: "paragraph", content: [{ type: "text", text: "due" }] }],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

describe("richDocSchema", () => {
  it("accetta i formati ammessi e toglie gli attributi che non si salvano", () => {
    const parsed = richDocSchema.parse(tiptap);
    const paragraph = parsed.content[1];
    if (paragraph?.type !== "paragraph") throw new Error("atteso un paragrafo");
    expect(paragraph.content?.[2]).toEqual({
      type: "text",
      text: "skyr",
      marks: [{ type: "italic" }, { type: "link", attrs: { href: "https://esempio.it" } }],
    });
    expect(parsed.content[0]).toEqual({
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: "Ricetta" }],
    });
  });

  it.each([
    ["blocchi di codice", { type: "doc", content: [{ type: "codeBlock" }] }],
    ["immagini", { type: "doc", content: [{ type: "image", attrs: { src: "x" } }] }],
    ["titolo di livello 1", { type: "doc", content: [{ type: "heading", attrs: { level: 1 } }] }],
    [
      "sottolineato",
      {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "a", marks: [{ type: "underline" }] }],
          },
        ],
      },
    ],
    ["link javascript:", link("javascript:alert(1)")],
    ["link data:", link("data:text/html,x")],
    ["link relativo", link("/admin")],
    ["testo HTML", "<p>ciao</p>"],
  ])("rifiuta %s", (_label, value) => {
    expect(richDocSchema.safeParse(value).success).toBe(false);
  });

  it("accetta link http, https e mailto", () => {
    for (const href of ["http://a.it", "https://a.it/b?c=1", "mailto:coach@studio.it"]) {
      expect(richDocSchema.safeParse(link(href)).success).toBe(true);
    }
  });

  it("rifiuta un annidamento troppo profondo", () => {
    let node: unknown = { type: "paragraph", content: [{ type: "text", text: "x" }] };
    for (let i = 0; i < 20; i++) {
      node = { type: "bulletList", content: [{ type: "listItem", content: [node] }] };
    }
    expect(richDocSchema.safeParse({ type: "doc", content: [node] }).success).toBe(false);
  });
});

describe("contatore e link", () => {
  it("conta solo il testo, senza formattazione", () => {
    expect(plainTextLength(tiptap)).toBe("RicettaUsa lo skyrunodue".length);
  });

  it("un documento con soli paragrafi vuoti è vuoto", () => {
    expect(isEmptyDoc({ type: "doc", content: [{ type: "paragraph" }] })).toBe(true);
    expect(isEmptyDoc(richDocSchema.parse(tiptap))).toBe(false);
  });

  it("aggiunge https:// e rifiuta i protocolli pericolosi", () => {
    expect(normalizeLinkHref("esempio.it/ricetta")).toBe("https://esempio.it/ricetta");
    expect(normalizeLinkHref("mailto:a@b.it")).toBe("mailto:a@b.it");
    expect(normalizeLinkHref("javascript:alert(1)")).toBeNull();
    expect(normalizeLinkHref("  ")).toBeNull();
  });
});
