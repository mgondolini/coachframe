import { describe, expect, it } from "vitest";

import { fail, ok } from "./action-result";
import { cn } from "./utils";

describe("cn", () => {
  it("risolve i conflitti tra classi Tailwind", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
  });

  it("ignora i valori falsy", () => {
    expect(cn("text-sm", false, undefined, "font-bold")).toBe("text-sm font-bold");
  });
});

describe("action-result", () => {
  it("crea un risultato di successo", () => {
    expect(ok({ id: 1 })).toEqual({ ok: true, data: { id: 1 } });
  });

  it("crea un risultato di errore", () => {
    expect(fail("Qualcosa è andato storto")).toEqual({
      ok: false,
      error: "Qualcosa è andato storto",
    });
  });
});
