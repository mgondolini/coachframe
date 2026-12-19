import { createFormatter } from "next-intl";
import { describe, expect, it } from "vitest";

import { formats, TIME_ZONE } from "@/i18n/config";

import { dayToDate, isSameRomeDay, relativeDay, romeDay } from "./dates";

// Lo stesso formatter che l'app usa con next-intl: lingua, fuso di Roma e formati con nome.
const format = createFormatter({ locale: "it", timeZone: TIME_ZONE, formats });

describe("formati delle date", () => {
  it("giorno e giorno con ora, nel fuso di Roma", () => {
    expect(format.dateTime(new Date("2026-12-31T23:30:00Z"), "day")).toBe("1 gennaio 2027");
    expect(format.dateTime(new Date("2026-09-12T16:30:00Z"), "dateTime")).toBe(
      "12 set 2026, 18:30",
    );
    expect(format.dateTime(new Date("2026-09-12T16:30:00Z"), "shortDay")).toBe("12 set 2026");
    expect(format.dateTime(new Date("2026-09-12T16:30:00Z"), "dayMonth")).toBe("12 set");
    expect(format.dateTime(new Date("2026-12-19T07:15:00Z"), "time")).toBe("08:15");
  });

  it("data di nascita senza spostamenti di fuso", () => {
    expect(format.dateTime(dayToDate("1988-03-14"), "day")).toBe("14 marzo 1988");
  });
});

describe("calcoli sui giorni a Roma", () => {
  const now = new Date("2026-12-19T10:00:00Z");

  it("oggi, ieri o un altro giorno", () => {
    expect(relativeDay("2026-12-19T07:15:00Z", now)).toBe("today");
    expect(relativeDay("2026-12-18T20:04:00Z", now)).toBe("yesterday");
    expect(relativeDay("2026-12-03T09:12:00Z", now)).toBe("other");
  });

  it("il giorno cambia a mezzanotte di Roma, non UTC", () => {
    expect(romeDay("2026-12-31T23:30:00Z")).toBe("2027-01-01");
    expect(isSameRomeDay("2026-12-31T23:30:00Z", "2027-01-01T10:00:00Z")).toBe(true);
  });
});
