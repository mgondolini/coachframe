import { describe, expect, it } from "vitest";

import { postDocSchema, postDocText, storedPostDoc, textToPostDoc } from "./post-doc";

const doc = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Ciao " },
        { type: "text", text: "@Ada Test", marks: [{ type: "bold" }] },
        { type: "hardBreak" },
        { type: "text", text: "a capo" },
      ],
    },
    {
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [{ type: "paragraph", content: [{ type: "text", text: "uno" }] }],
        },
        {
          type: "listItem",
          content: [{ type: "paragraph", content: [{ type: "text", text: "due" }] }],
        },
      ],
    },
    { type: "paragraph" },
  ],
};

describe("testo formattato dei post", () => {
  it("postDocText: righe, a capo e voci dell'elenco con il pallino", () => {
    expect(postDocText(postDocSchema.parse(doc))).toBe("Ciao @Ada Test\na capo\n• uno\n• due");
  });

  it("accetta solo i formati ammessi", () => {
    const heading = { type: "doc", content: [{ type: "heading", attrs: { level: 2 } }] };
    expect(postDocSchema.safeParse(heading).success).toBe(false);
    const strike = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "strike" }] }] },
      ],
    };
    expect(postDocSchema.safeParse(strike).success).toBe(false);
    const script = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "x",
              marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
            },
          ],
        },
      ],
    };
    expect(postDocSchema.safeParse(script).success).toBe(false);
  });

  it("del link tiene solo l'indirizzo", () => {
    const link = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "sito",
              marks: [{ type: "link", attrs: { href: "https://esempio.it", target: "_blank" } }],
            },
          ],
        },
      ],
    };
    expect(JSON.stringify(postDocSchema.parse(link))).not.toContain("_blank");
  });

  it("textToPostDoc: un post senza editor torna lo stesso testo", () => {
    const body = "prima riga\n\nterza riga";
    expect(postDocText(textToPostDoc(body))).toBe(body);
  });

  it("storedPostDoc: null per un documento non valido", () => {
    expect(storedPostDoc({ type: "doc", content: [{ type: "image" }] })).toBeNull();
    expect(storedPostDoc(null)).toBeNull();
  });
});
