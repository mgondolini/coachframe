"use client";

import { PanelRight, RectangleHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, type ReactNode, use, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Scelta "Schermo ampio", ricordata per le prossime visite. */
const STORAGE_KEY = "coachframe:player-schermo-ampio";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readWide(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function saveWide(wide: boolean) {
  try {
    if (wide) window.localStorage.setItem(STORAGE_KEY, "1");
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // localStorage non disponibile: la scelta vale fino al prossimo caricamento.
  }
  for (const listener of listeners) listener();
}

const WideContext = createContext<{ wide: boolean; toggle: () => void }>({
  wide: false,
  toggle: () => {},
});

/** Schermo ampio attivo: per l'elenco del modulo, che passa sotto il player. */
export function usePlayerWide(): boolean {
  return use(WideContext).wide;
}

type PlayerLayoutProps = {
  /** Colonna del player: player, dettagli e nota. */
  children: ReactNode;
  /** Elenco del modulo: a destra, o sotto il player con lo schermo ampio. */
  aside: ReactNode;
};

/**
 * Pagina di riproduzione (V-04). Da lg in su: player nella colonna flessibile ed elenco in una
 * colonna di 380 px; con "Schermo ampio" il player prende tutta la larghezza e l'elenco va
 * sotto. Sotto lg una colonna sola, come prima.
 */
export function PlayerLayout({ children, aside }: PlayerLayoutProps) {
  const wide = useSyncExternalStore(subscribe, readWide, () => false);
  return (
    <WideContext value={{ wide, toggle: () => saveWide(!wide) }}>
      <div
        data-player-layout={wide ? "wide" : "side"}
        className={cn("grid gap-6 lg:gap-7", !wide && "lg:grid-cols-[minmax(0,1fr)_380px]")}
      >
        <div className="flex min-w-0 flex-col gap-5">{children}</div>
        {aside}
      </div>
    </WideContext>
  );
}

/** "Schermo ampio" / "Mostra elenco a lato". */
export function PlayerWideToggle() {
  const t = useTranslations("videos.client.player");
  const { wide, toggle } = use(WideContext);
  const Icon = wide ? PanelRight : RectangleHorizontal;
  return (
    <Button type="button" variant="outline" onClick={toggle}>
      <Icon aria-hidden data-icon="inline-start" />
      {wide ? t("showList") : t("wide")}
    </Button>
  );
}
