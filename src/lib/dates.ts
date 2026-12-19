import { TIME_ZONE } from "@/i18n/config";

/**
 * Calcoli sulle date nel fuso di Roma (il server su Netlify gira in UTC). Per mostrare date
 * e orari si usa sempre il formatter di next-intl, con i formati di src/i18n/config.ts.
 */

const isoDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toDate(value: Date | string): Date {
  return typeof value === "string" ? new Date(value) : value;
}

/** Giorno di calendario a Roma, AAAA-MM-GG: serve a confrontare giorni, non a mostrarli. */
export function romeDay(value: Date | string): string {
  return isoDayFormat.format(toDate(value));
}

/** Stesso giorno di calendario a Roma. */
export function isSameRomeDay(a: Date | string, b: Date | string): boolean {
  return romeDay(a) === romeDay(b);
}

/** "today" e "yesterday" scelgono il testo "Oggi, 08:15" o "Ieri, 21:04" (A-05). */
export function relativeDay(value: Date | string, now: Date): "today" | "yesterday" | "other" {
  const day = romeDay(value);
  if (day === romeDay(now)) return "today";
  if (day === romeDay(new Date(now.getTime() - 24 * 60 * 60 * 1000))) return "yesterday";
  return "other";
}

/** Una data di solo giorno (data di nascita) come istante a mezzogiorno UTC: stesso giorno a Roma. */
export function dayToDate(isoDay: string): Date {
  return new Date(`${isoDay}T12:00:00Z`);
}
