import { describe, expect, it } from "vitest";

import { formatBirthDate, formatDateTime, formatDay, formatLastSeen } from "./dates";

describe("date nel fuso di Roma", () => {
  it("mostra giorno e ora italiani anche se il server è in UTC", () => {
    // 23:30 UTC del 31 dicembre = 00:30 del 1° gennaio a Roma.
    expect(formatDay("2026-12-31T23:30:00Z")).toBe("1 gennaio 2027");
    expect(formatDateTime("2026-09-12T16:30:00Z")).toBe("12 set 2026, 18:30");
  });

  it("dice Oggi e Ieri per l'ultimo accesso", () => {
    const now = new Date("2026-12-19T10:00:00Z");
    expect(formatLastSeen("2026-12-19T07:15:00Z", now)).toBe("Oggi, 08:15");
    expect(formatLastSeen("2026-12-18T20:04:00Z", now)).toBe("Ieri, 21:04");
    expect(formatLastSeen("2026-12-03T09:12:00Z", now)).toBe("3 dic 2026, 10:12");
  });

  it("la data di nascita non si sposta di giorno", () => {
    expect(formatBirthDate("1988-03-14")).toBe("14 marzo 1988");
  });
});
