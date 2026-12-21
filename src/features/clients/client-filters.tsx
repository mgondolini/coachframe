"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MY_CLIENTS_PARAM } from "@/lib/clients";
import type { StaffOption } from "@/server/services/clients.service";
import { useTranslations } from "next-intl";

const SELECT_CLASSES =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";

/**
 * Filtro per coach e ricerca per nome o email (A-01). Aggiornano l'indirizzo, così l'elenco
 * filtrato si può ricaricare o condividere; la ricerca parte mentre si scrive.
 */
export function ClientFilters({ coaches }: { coaches: StaffOption[] }) {
  const t = useTranslations("clients.filters");
  const tc = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);
  const [syncedQuery, setSyncedQuery] = useState(urlQuery);
  // L'indirizzo è cambiato da fuori (es. "Azzera i filtri"): il campo si allinea.
  if (urlQuery !== syncedQuery) {
    setSyncedQuery(urlQuery);
    if (urlQuery !== query.trim()) setQuery(urlQuery);
  }
  const [, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function update(name: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(name, value);
    else params.delete(name);
    const search = params.toString();
    startTransition(() => {
      router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
    });
  }

  function onQueryChange(value: string) {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => update("q", value.trim()), 300);
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex flex-col gap-2 sm:w-56">
        <Label htmlFor="filtro-coach">{t("coach")}</Label>
        <select
          id="filtro-coach"
          className={SELECT_CLASSES}
          value={searchParams.get("coach") ?? ""}
          onChange={(event) => update("coach", event.target.value)}
        >
          <option value="">{t("allCoaches")}</option>
          <option value={MY_CLIENTS_PARAM}>{t("myClients")}</option>
          {coaches.map((coach) => (
            <option key={coach.id} value={coach.id}>
              {coach.name || tc("unnamed")}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <Label htmlFor="cerca-cliente">{t("search")}</Label>
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="cerca-cliente"
            type="search"
            className="pl-9"
            placeholder={t("searchPlaceholder")}
            autoComplete="off"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
