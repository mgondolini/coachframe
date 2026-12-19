import { describe, expect, it } from "vitest";

import { moduleSchema } from "./modules.schema";
import { addVideoSchema, youtubeUrlField } from "./videos.schema";

const video = {
  youtubeId: "dQw4w9WgXcQ",
  title: " Overnight oats ",
  moduleId: "11111111-1111-4111-8111-111111111111",
  note: "",
  status: "published" as const,
};

describe("addVideoSchema", () => {
  it("accetta un video valido e pulisce il titolo", () => {
    expect(addVideoSchema.parse(video).title).toBe("Overnight oats");
  });

  it.each([
    ["youtubeId", "", "videos.errors.verifyFirst"],
    ["title", " ", "validation.videoTitleRequired"],
    ["title", "x".repeat(101), "validation.videoTitleTooLong"],
    ["moduleId", "", "validation.moduleRequired"],
    ["note", "x".repeat(1001), "validation.videoNoteTooLong"],
  ] as const)("%s = %j dà %s", (field, value, code) => {
    const result = addVideoSchema.safeParse({ ...video, [field]: value });
    expect(result.error?.issues[0]?.message).toBe(code);
  });

  it("accetta una nota di 1.000 caratteri", () => {
    expect(addVideoSchema.safeParse({ ...video, note: "x".repeat(1000) }).success).toBe(true);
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
  it("limita nome a 40 e descrizione a 200 caratteri", () => {
    const base = { title: "Alimentazione", description: "", alwaysIncluded: false };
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
