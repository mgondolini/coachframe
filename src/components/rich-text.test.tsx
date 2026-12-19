import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { richDocSchema } from "@/lib/rich-text";

import { RichTextView } from "./rich-text";

describe("RichTextView", () => {
  it("apre i link in una nuova scheda con noopener noreferrer", () => {
    const doc = richDocSchema.parse({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: "Porzioni" }] },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "ricetta",
              marks: [{ type: "bold" }, { type: "link", attrs: { href: "https://esempio.it" } }],
            },
          ],
        },
      ],
    });
    render(<RichTextView doc={doc} />);
    const link = screen.getByRole("link", { name: "ricetta" });
    expect(link).toHaveAttribute("href", "https://esempio.it");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("heading", { level: 4, name: "Porzioni" })).toBeInTheDocument();
  });
});
