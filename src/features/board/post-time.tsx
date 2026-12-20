"use client";

import { useFormatter, useNow } from "next-intl";

const DAY_MS = 24 * 60 * 60 * 1000;

/** "5 minuti fa" nell'ultima settimana, poi la data. */
export function PostTime({ value }: { value: string }) {
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const date = new Date(value);
  const recent = now.getTime() - date.getTime() < 7 * DAY_MS;
  return (
    <time dateTime={value} suppressHydrationWarning>
      {recent ? format.relativeTime(date, now) : format.dateTime(date, "dateTime")}
    </time>
  );
}
