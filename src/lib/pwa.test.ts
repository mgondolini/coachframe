import { describe, expect, it } from "vitest";

import { appInitial, isPwaIconVariant, pwaIconUrl } from "./pwa";

describe("appInitial", () => {
  it("prende la prima lettera o cifra, maiuscola", () => {
    expect(appInitial("coachframe")).toBe("C");
    expect(appInitial("  «èlite» studio")).toBe("È");
    expect(appInitial("3 passi")).toBe("3");
  });

  it("usa un segnaposto se il nome non ha lettere", () => {
    expect(appInitial("—")).toBe("?");
  });
});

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
