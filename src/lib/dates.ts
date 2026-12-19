/**
 * Date e orari per le persone, sempre nel fuso di Roma: il server su Netlify gira in UTC.
 */
export const APP_TIME_ZONE = "Europe/Rome";

const dayFormat = new Intl.DateTimeFormat("it-IT", {
  timeZone: APP_TIME_ZONE,
  day: "numeric",
  month: "long",
  year: "numeric",
});

const shortDayFormat = new Intl.DateTimeFormat("it-IT", {
  timeZone: APP_TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

const timeFormat = new Intl.DateTimeFormat("it-IT", {
  timeZone: APP_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});

const isoDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toDate(value: Date | string): Date {
  return typeof value === "string" ? new Date(value) : value;
}

/** "12 settembre 2026" */
export function formatDay(value: Date | string): string {
  return dayFormat.format(toDate(value));
}

/** "12 set 2026, 18:30" */
export function formatDateTime(value: Date | string): string {
  const date = toDate(value);
  return `${shortDayFormat.format(date)}, ${timeFormat.format(date)}`;
}

/** Giorno di calendario a Roma, AAAA-MM-GG. */
export function romeDay(value: Date | string): string {
  return isoDayFormat.format(toDate(value));
}

/** "Oggi, 08:15", "Ieri, 21:04" oppure "3 dic 2026, 10:12". */
export function formatLastSeen(value: Date | string, now: Date): string {
  const date = toDate(value);
  const day = romeDay(date);
  if (day === romeDay(now)) return `Oggi, ${timeFormat.format(date)}`;
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (day === romeDay(yesterday)) return `Ieri, ${timeFormat.format(date)}`;
  return formatDateTime(date);
}

/** Data di nascita (solo giorno, senza fuso): "14 marzo 1988". */
export function formatBirthDate(isoDay: string): string {
  return dayFormat.format(new Date(`${isoDay}T12:00:00Z`));
}
