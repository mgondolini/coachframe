import { describe, expect, it } from "vitest";

import { insertMention, keepMentions, mentionQuery, splitMentions } from "./mentions";

const elio = { id: "e", name: "Elio Prova" };
const anna = { id: "a", name: "Anna" };
const annaMaria = { id: "am", name: "Anna Maria" };

describe("keepMentions", () => {
  it("tiene solo le menzioni ancora nel testo, una volta sola", () => {
    expect(keepMentions("Ciao @Elio Prova", [elio, anna, elio])).toEqual([elio]);
  });

  it("non conta un nome che continua con altre lettere", () => {
    expect(keepMentions("@Annalisa", [anna])).toEqual([]);
    expect(keepMentions("mail@Anna", [anna])).toEqual([]);
  });
});

describe("splitMentions", () => {
  it("separa le menzioni dal testo", () => {
    expect(splitMentions("Ciao @Elio Prova, come va?", [elio])).toEqual([
      { text: "Ciao " },
      { text: "@Elio Prova", mention: elio },
      { text: ", come va?" },
    ]);
  });

  it("preferisce il nome più lungo", () => {
    expect(splitMentions("@Anna Maria e @Anna", [anna, annaMaria])).toEqual([
      { text: "@Anna Maria", mention: annaMaria },
      { text: " e " },
      { text: "@Anna", mention: anna },
    ]);
  });

  it("lascia come testo un @ scritto a mano", () => {
    expect(splitMentions("scrivi a @Luca", [elio])).toEqual([{ text: "scrivi a @Luca" }]);
  });
});

describe("mentionQuery", () => {
  it("trova la menzione in scrittura prima del cursore", () => {
    expect(mentionQuery("Ciao @El", 8)).toEqual({ start: 5, query: "El" });
    expect(mentionQuery("@", 1)).toEqual({ start: 0, query: "" });
    expect(mentionQuery("Ciao @Elio Pr", 13)).toEqual({ start: 5, query: "Elio Pr" });
  });

  it("ignora gli indirizzi email e il testo dopo due parole", () => {
    expect(mentionQuery("mail@ex", 7)).toBeNull();
    expect(mentionQuery("@Elio Prova ciao", 16)).toBeNull();
    expect(mentionQuery("Ciao", 4)).toBeNull();
  });
});

describe("insertMention", () => {
  it("sostituisce la menzione in scrittura e sposta il cursore", () => {
    expect(insertMention("Ciao @El grazie", 5, 8, "Elio Prova")).toEqual({
      body: "Ciao @Elio Prova grazie",
      caret: 17,
    });
  });
});
