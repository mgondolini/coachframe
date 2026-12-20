import { describe, expect, it } from "vitest";

import { pickCoachContact } from "./coach-contact";

const marketing = { topicId: "m", name: "Sara", phone: "+393331111111" };
const vendite = { topicId: "v", name: "Luca", phone: "+393332222222" };
const noPhone = { topicId: "v", name: "Anna", phone: null };

describe("pickCoachContact", () => {
  it("sceglie il coach del tema del modulo", () => {
    expect(pickCoachContact([marketing, vendite], "v")).toBe(vendite);
  });

  it("senza tema, o se il coach del tema non ha il cellulare, usa il primo con il cellulare", () => {
    expect(pickCoachContact([marketing, vendite], null)).toBe(marketing);
    expect(pickCoachContact([marketing, noPhone], "v")).toBe(marketing);
    expect(pickCoachContact([marketing], "x")).toBe(marketing);
  });

  it("null se nessun coach ha il cellulare", () => {
    expect(pickCoachContact([noPhone], "v")).toBeNull();
    expect(pickCoachContact([], null)).toBeNull();
  });
});
