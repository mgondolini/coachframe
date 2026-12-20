import { describe, expect, it } from "vitest";

import { moduleSchema } from "./modules.schema";
import { updateVideoSchema, videoSchema, youtubeUrlField } from "./videos.schema";

const doc = (text: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});

const video = {
  youtubeId: "dQw4w9WgXcQ",
  title: " Overnight oats ",
  moduleId: "11111111-1111-4111-8111-111111111111",
  note: null,
  status: "published" as const,
};

describe("videoSchema", () => {
  it("accetta un video valido e pulisce il titolo", () => {
    expect(videoSchema.parse(video).title).toBe("Overnight oats");
  });

  it.each([
    ["youtubeId", "", "videos.errors.verifyFirst"],
    ["title", " ", "validation.videoTitleRequired"],
    ["title", "x".repeat(121), "validation.videoTitleTooLong"],
    ["moduleId", "", "validation.moduleRequired"],
    ["note", doc("x".repeat(1001)), "validation.videoNoteTooLong"],
    ["note", { type: "doc", content: [{ type: "codeBlock" }] }, "validation.videoNoteInvalid"],
    ["note", "<b>html</b>", "validation.videoNoteInvalid"],
  ] as const)("%s = … dà %s", (field, value, code) => {
    const result = videoSchema.safeParse({ ...video, [field]: value });
    expect(result.error?.issues[0]?.message).toBe(code);
  });

  it("accetta un titolo di 120 caratteri e una nota di 1.000", () => {
    expect(videoSchema.safeParse({ ...video, title: "x".repeat(120) }).success).toBe(true);
    expect(videoSchema.safeParse({ ...video, note: doc("x".repeat(1000)) }).success).toBe(true);
  });

  it("una nota senza testo diventa null", () => {
    const empty = { type: "doc", content: [{ type: "paragraph" }] };
    expect(videoSchema.parse({ ...video, note: empty }).note).toBeNull();
  });

  it("la modifica vuole l'id del video", () => {
    expect(updateVideoSchema.safeParse(video).success).toBe(false);
    expect(
      updateVideoSchema.safeParse({ ...video, videoId: "22222222-2222-4222-8222-222222222222" })
        .success,
    ).toBe(true);
  });
});

describe("youtubeUrlField", () => {
  it("accetta i link dei video e rifiuta il resto", () => {
    expect(youtubeUrlField.safeParse("https://youtu.be/dQw4w9WgXcQ").success).toBe(true);
    expect(youtubeUrlField.safeParse("").error?.issues[0]?.message).toBe(
      "validation.youtubeUrlRequired",
    );
    expect(youtubeUrlField.safeParse("https://vimeo.com/1").error?.issues[0]?.message).toBe(
      "validation.youtubeUrlInvalid",
    );
  });
});

describe("moduleSchema", () => {
  it("accetta un tema facoltativo, solo come id", () => {
    const base = { title: "Vendite", description: "", alwaysIncluded: false };
    expect(moduleSchema.safeParse({ ...base, topicId: null }).success).toBe(true);
    expect(
      moduleSchema.safeParse({ ...base, topicId: "11111111-1111-4111-8111-111111111111" }).success,
    ).toBe(true);
    expect(moduleSchema.safeParse({ ...base, topicId: "marketing" }).success).toBe(false);
  });

  it("limita nome a 40 e descrizione a 200 caratteri", () => {
    const base = { title: "Alimentazione", description: "", alwaysIncluded: false, topicId: null };
    expect(moduleSchema.safeParse(base).success).toBe(true);
    expect(moduleSchema.safeParse({ ...base, title: "x".repeat(40) }).success).toBe(true);
    expect(
      moduleSchema.safeParse({ ...base, title: "x".repeat(41) }).error?.issues[0]?.message,
    ).toBe("validation.moduleTitleTooLong");
    expect(moduleSchema.safeParse({ ...base, title: "  " }).error?.issues[0]?.message).toBe(
      "validation.moduleTitleRequired",
    );
    expect(
      moduleSchema.safeParse({ ...base, description: "x".repeat(201) }).error?.issues[0]?.message,
    ).toBe("validation.moduleDescriptionTooLong");
  });
});
