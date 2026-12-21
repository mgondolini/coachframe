import { describe, expect, it } from "vitest";

import {
  ageOn,
  canSendInvite,
  clientJourney,
  displayClientStatus,
  filterClients,
  nextPhases,
  parseClientFilters,
} from "./clients";

const COACH_A = "11111111-1111-4111-8111-111111111111";
const COACH_B = "22222222-2222-4222-8222-222222222222";

const clients = [
  {
    fullName: "Giulia Rossi",
    email: "giulia@esempio.it",
    // Due coach: uno per Marketing, uno per Vendite.
    coachIds: [COACH_A, COACH_B],
    journey: "in_progress",
  },
  { fullName: "Èlena Galli", email: "elena@esempio.it", coachIds: [COACH_B], journey: "paused" },
  { fullName: "Paolo Neri", email: null, coachIds: [COACH_A], journey: "awaiting" },
  {
    fullName: "Chiara Moretti",
    email: "chiara@esempio.it",
    coachIds: [],
    journey: "completed",
  },
] as const;

describe("filtri dell'elenco clienti", () => {
  it("legge stato, coach e ricerca dall'indirizzo e ignora valori sconosciuti", () => {
    expect(parseClientFilters({ stato: "in-pausa", coach: COACH_A, q: "  giulia " })).toEqual({
      journey: "paused",
      coachId: COACH_A,
      mine: false,
      query: "giulia",
    });
    expect(parseClientFilters({ stato: "boh", coach: "admin", q: undefined })).toEqual({
      journey: null,
      coachId: null,
      mine: false,
      query: "",
    });
    expect(parseClientFilters({ coach: "miei" })).toMatchObject({ coachId: null, mine: true });
  });

  it("il filtro per coach trova i clienti in cui è di riferimento per almeno un tema", () => {
    const names = (coachId: string) =>
      filterClients([...clients], { journey: null, coachId, query: "" }).rows.map(
        (client) => client.fullName,
      );
    expect(names(COACH_A)).toEqual(["Giulia Rossi", "Paolo Neri"]);
    expect(names(COACH_B)).toEqual(["Giulia Rossi", "Èlena Galli"]);
  });

  it("conta per stato dopo coach e ricerca, poi filtra per stato", () => {
    const byCoach = filterClients([...clients], { journey: null, coachId: COACH_A, query: "" });
    expect(byCoach.counts).toEqual({
      all: 2,
      in_progress: 1,
      awaiting: 1,
      paused: 0,
      completed: 0,
    });

    const awaiting = filterClients([...clients], { journey: "awaiting", coachId: null, query: "" });
    expect(awaiting.rows.map((client) => client.fullName)).toEqual(["Paolo Neri"]);
    expect(awaiting.counts.all).toBe(4);
  });

  it("cerca per nome o email senza badare a maiuscole e accenti", () => {
    const search = (query: string) =>
      filterClients([...clients], { journey: null, coachId: null, query }).rows.map(
        (client) => client.fullName,
      );
    expect(search("ELENA")).toEqual(["Èlena Galli"]);
    expect(search("chiara@")).toEqual(["Chiara Moretti"]);
    expect(search("nessuno")).toEqual([]);
  });
});

describe("stato e fase del cliente", () => {
  it("senza fase il cliente è in attesa di attivazione", () => {
    expect(clientJourney(null)).toBe("awaiting");
    expect(clientJourney("paused")).toBe("paused");
  });

  it("permette solo i cambi di fase previsti", () => {
    expect(nextPhases("in_progress")).toEqual(["paused", "completed"]);
    expect(nextPhases("paused")).toEqual(["in_progress", "completed"]);
    expect(nextPhases("completed")).toEqual(["in_progress"]);
    expect(nextPhases(null)).toEqual([]);
  });

  it("manda link a tutti tranne agli account disattivati", () => {
    expect(canSendInvite("to_invite")).toBe(true);
    expect(canSendInvite("active")).toBe(true);
    expect(canSendInvite("disabled")).toBe(false);
  });

  it("un invito scaduto si mostra come Invito scaduto", () => {
    const now = new Date("2026-12-19T10:00:00Z");
    expect(displayClientStatus("invited", "2026-12-18T10:00:00Z", now)).toBe("expired");
    expect(displayClientStatus("invited", "2026-12-20T10:00:00Z", now)).toBe("invited");
    expect(displayClientStatus("active", "2026-12-18T10:00:00Z", now)).toBe("active");
  });

  it("calcola l'età compiuta", () => {
    const today = new Date(2026, 11, 19);
    expect(ageOn("1988-03-14", today)).toBe(38);
    expect(ageOn("1988-12-20", today)).toBe(37);
    expect(ageOn("1988-12-19", today)).toBe(38);
  });
});
