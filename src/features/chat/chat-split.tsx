"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { OnlineProvider } from "./online-context";

type ChatSplitProps = { header: ReactNode; list: ReactNode; children: ReactNode };

/**
 * Chat su due colonne da 1024 px in su: elenco e conversazione affiancati. Sotto, due pagine:
 * l'elenco in /chat, la conversazione (o "Nuova chat") al posto dell'elenco.
 */
export function ChatSplit({ header, list, children }: ChatSplitProps) {
  const segment = useSelectedLayoutSegment();
  const open = segment !== null;
  return (
    <OnlineProvider>
      <div className="flex flex-col">
        <div className={cn(open && "hidden lg:block")}>{header}</div>
        <div className="grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[20px] border bg-card lg:h-[calc(100dvh-12rem)] lg:min-h-[32rem] lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div
            className={cn(
              "min-h-0 border-r",
              open && "hidden lg:flex lg:flex-col",
              !open && "flex flex-col",
            )}
          >
            {list}
          </div>
          <div
            className={cn(
              "min-h-0 flex-col bg-background",
              open ? "flex h-[calc(100dvh-13rem)] lg:h-auto" : "hidden lg:flex",
            )}
          >
            {children}
          </div>
        </div>
      </div>
    </OnlineProvider>
  );
}
