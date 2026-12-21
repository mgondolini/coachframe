import { describe, expect, it } from "vitest";

import { pickCoachChat } from "./coach-contact";

const sara = { coachId: "sara", topicIds: ["m"] };
const luca = { coachId: "luca", topicIds: ["v", "x"] };

describe("pickCoachChat", () => {
  it("sceglie il coach del tema del modulo", () => {
    expect(pickCoachChat([sara, luca], "v")).toEqual({ kind: "coach", coachId: "luca" });
  });

  it("senza tema, con un solo coach di riferimento, scrive a lui", () => {
    expect(pickCoachChat([sara], null)).toEqual({ kind: "coach", coachId: "sara" });
    expect(pickCoachChat([sara], "v")).toEqual({ kind: "coach", coachId: "sara" });
  });

  it("senza tema, con più coach, si sceglie a chi scrivere", () => {
    expect(pickCoachChat([sara, luca], null)).toEqual({ kind: "choose" });
    expect(pickCoachChat([sara, luca], "z")).toEqual({ kind: "choose" });
  });

  it("null senza chat coach aperte", () => {
    expect(pickCoachChat([], null)).toBeNull();
  });
});
