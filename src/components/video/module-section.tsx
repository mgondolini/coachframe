"use client";

import { ChevronDown, Folder } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useSyncExternalStore } from "react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ModuleSectionProps = {
  /** Id dell'elemento e ancora nell'indirizzo (#sottomodulo-…): apre la sezione e ci scorre. */
  anchor: string;
  /** Chiave in sessionStorage dello stato aperta o chiusa. */
  storageKey: string;
  /** "Introduzione", "Sottomodulo 1"… */
  label: string;
  title: string;
  /** "2 video · 1 di 2 visti" o "completato". */
  meta: string;
  /** "2 nuovi", se ce ne sono. */
  newText?: string | null;
  /** Aperta all'inizio: ha video da guardare. */
  defaultOpen: boolean;
  children: ReactNode;
};

const OPEN = "1";
const CLOSED = "0";
const listeners = new Set<() => void>();
/** Copia in memoria, per quando sessionStorage non si può usare. */
const memory = new Map<string, string>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function store(key: string, value: string) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // sessionStorage non disponibile (navigazione privata): lo stato vale solo ora.
  }
  memory.set(key, value);
  for (const listener of listeners) listener();
}

function read(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

/**
 * Sezione a fisarmonica della pagina del modulo (V-02). L'intestazione è un button con
 * aria-expanded e aria-controls; lo stato resta per la sessione.
 */
export function ModuleSection({
  anchor,
  storageKey,
  label,
  title,
  meta,
  newText,
  defaultOpen,
  children,
}: ModuleSectionProps) {
  const panelId = useId();
  const ref = useRef<HTMLElement>(null);
  const stored = useSyncExternalStore(
    subscribe,
    () => read(storageKey),
    () => null,
  );
  const open = stored === OPEN ? true : stored === CLOSED ? false : defaultOpen;

  // Indirizzo con l'ancora della sezione: la apre e ci scorre.
  useEffect(() => {
    const reveal = () => {
      if (window.location.hash !== `#${anchor}`) return;
      store(storageKey, OPEN);
      requestAnimationFrame(() => ref.current?.scrollIntoView({ block: "start" }));
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, [anchor, storageKey]);

  return (
    <section
      ref={ref}
      id={anchor}
      aria-labelledby={`${panelId}-titolo`}
      className="scroll-mt-4 overflow-hidden rounded-3xl border bg-card"
    >
      <h3 id={`${panelId}-titolo`}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => store(storageKey, open ? CLOSED : OPEN)}
          className="flex min-h-11 w-full items-center gap-3 p-4 text-left outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
        >
          <span
            aria-hidden
            className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary text-brand"
          >
            <Folder className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {label}
            </span>
            <span className="font-semibold wrap-anywhere text-foreground">{title}</span>
            <span className="text-sm text-muted-foreground">{meta}</span>
          </span>
          {newText ? (
            <Badge variant="peach" className="shrink-0">
              {newText}
            </Badge>
          ) : null}
          <ChevronDown
            aria-hidden
            className={cn(
              "size-5 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
      </h3>
      <div id={panelId} hidden={!open} className="border-t px-2 py-2">
        {children}
      </div>
    </section>
  );
}
