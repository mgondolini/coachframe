import { describe, expect, it } from "vitest";

import { staffDeleteBlock } from "./team";

const admin = { id: "admin", role: "admin" as const };
const coach = { id: "coach", role: "coach" as const };

describe("staffDeleteBlock", () => {
  it("l'admin elimina un account Coach senza clienti", () => {
    expect(staffDeleteBlock({ actor: admin, target: coach, clientsCount: 0 })).toBeNull();
  });

  it("un account Coach non elimina nessuno", () => {
    const other = { id: "altra", role: "coach" as const };
    expect(staffDeleteBlock({ actor: coach, target: other, clientsCount: 0 })).toBe("not_allowed");
  });

  it("l'admin non elimina sé stessa", () => {
    expect(staffDeleteBlock({ actor: admin, target: admin, clientsCount: 0 })).toBe("self");
  });

  it("gli account admin non si eliminano", () => {
    const otherAdmin = { id: "admin2", role: "admin" as const };
    expect(staffDeleteBlock({ actor: admin, target: otherAdmin, clientsCount: 0 })).toBe(
      "not_coach",
    );
  });

  it("chi è ancora coach di riferimento non si elimina (ST-06)", () => {
    expect(staffDeleteBlock({ actor: admin, target: coach, clientsCount: 2 })).toBe("has_clients");
  });
});
