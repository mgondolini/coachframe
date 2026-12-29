import { describe, expect, it } from "vitest";

import { textToPostDoc } from "@/lib/post-doc";

import { postImageUploadSchema, postSchema } from "./posts.schema";

const topicId = "6f1c1b0e-1d3a-4c55-9b7a-2a3f4e5d6c7b";
const userId = "0b6a4c38-6f0d-4d7e-9e43-8f1a2b3c4d5e";
const image = (n: number) => `${userId}/00000000-0000-4000-8000-00000000000${n}.jpg`;

describe("postSchema", () => {
  it("ricava il testo semplice dal documento", () => {
    const parsed = postSchema.parse({ doc: textToPostDoc("  Ciao\nmondo "), topicIds: [topicId] });
    expect(parsed.body).toBe("Ciao\nmondo");
    expect(parsed.imagePaths).toEqual([]);
  });

  it("chiede il testo e non supera i 2.000 caratteri", () => {
    expect(postSchema.safeParse({ doc: textToPostDoc(""), topicIds: [topicId] }).success).toBe(
      false,
    );
    const long = textToPostDoc("x".repeat(2001));
    const result = postSchema.safeParse({ doc: long, topicIds: [topicId] });
    expect(result.error?.issues[0]?.message).toBe("validation.postBodyTooLong");
  });

  it("al massimo 4 foto, senza doppioni, nella cartella giusta", () => {
    const base = { doc: textToPostDoc("Foto"), topicIds: [topicId] };
    expect(postSchema.safeParse({ ...base, imagePaths: [1, 2, 3, 4].map(image) }).success).toBe(
      true,
    );
    expect(postSchema.safeParse({ ...base, imagePaths: [1, 2, 3, 4, 5].map(image) }).success).toBe(
      false,
    );
    expect(postSchema.safeParse({ ...base, imagePaths: [image(1), image(1)] }).success).toBe(false);
    expect(postSchema.safeParse({ ...base, imagePaths: ["../altro/x.jpg"] }).success).toBe(false);
  });
});

describe("postImageUploadSchema", () => {
  it("solo JPG, PNG o WebP fino a 10 MB", () => {
    expect(postImageUploadSchema.safeParse({ type: "image/png", size: 1000 }).success).toBe(true);
    expect(postImageUploadSchema.safeParse({ type: "image/gif", size: 1000 }).success).toBe(false);
    expect(
      postImageUploadSchema.safeParse({ type: "image/jpeg", size: 10 * 1024 * 1024 + 1 }).success,
    ).toBe(false);
  });
});
