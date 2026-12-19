import type { Formats } from "next-intl";

/** Lingue dell'interfaccia. Per aggiungerne una: messages/<lingua>.json e la lingua qui. */
export const LOCALES = ["it"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "it";

/** Date e orari sempre nel fuso di Roma: il server su Netlify gira in UTC. */
export const TIME_ZONE = "Europe/Rome";

/** Formati con nome, da usare con format.dateTime(data, "day") e simili. */
export const formats = {
  dateTime: {
    /** "12 settembre 2026" */
    day: { day: "numeric", month: "long", year: "numeric" },
    /** "12 set 2026, 18:30" */
    dateTime: {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    },
    /** "12 set 2026" */
    shortDay: { day: "numeric", month: "short", year: "numeric" },
    /** "mercoledì 16 dicembre" */
    weekday: { weekday: "long", day: "numeric", month: "long" },
    /** "12 set" */
    dayMonth: { day: "numeric", month: "short" },
    /** "18:30" */
    time: { hour: "2-digit", minute: "2-digit" },
  },
  number: {
    /** "1.000": in italiano Intl non separa le migliaia sotto 10.000, nei contatori sì. */
    count: { useGrouping: "always" },
  },
} satisfies Formats;
