import { describe, expect, it } from "vitest";

import { isPwaIconVariant, pwaIconUrl } from "./pwa";

describe("icone", () => {
  it("riconosce solo le varianti note", () => {
    expect(isPwaIconVariant("192")).toBe(true);
    expect(isPwaIconVariant("apple")).toBe(true);
    expect(isPwaIconVariant("toString")).toBe(false);
    expect(isPwaIconVariant("64")).toBe(false);
  });

  it("mette la versione nell'indirizzo", () => {
    expect(pwaIconUrl("512", "logo a.webp")).toBe("/icona/512?v=logo%20a.webp");
  });
});
