import { History } from "lucide-react";

import { formatDateTime } from "@/lib/dates";
import type { ClientHistoryItem } from "@/server/services/clients.service";

import { DetailCard } from "./detail-card";

/** "Storico del percorso" (A-04, ST-02): ogni evento con data e autore, dal più recente. */
export function ClientHistory({ items }: { items: ClientHistoryItem[] }) {
  return (
    <DetailCard title="Storico del percorso">
      {items.length === 0 ? (
        <p className="flex items-center gap-2 text-base text-muted-foreground">
          <History aria-hidden className="size-4" />
          Ancora nessun evento.
        </p>
      ) : (
        <ol className="flex flex-col">
          {items.map((item) => (
            <li
              key={item.id}
              className="relative flex gap-3 pb-4 before:absolute before:top-4 before:bottom-0 before:left-[5px] before:w-px before:bg-border last:pb-0 last:before:hidden"
            >
              <span aria-hidden className="mt-1.5 size-[11px] shrink-0 rounded-full bg-brand" />
              <span className="flex flex-col">
                <span className="text-base text-foreground">{item.title}</span>
                <span className="text-sm text-muted-foreground">
                  <time dateTime={item.at}>{formatDateTime(item.at)}</time> · {item.author}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </DetailCard>
  );
}
