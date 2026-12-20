import { History } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import type {
  ClientHistoryAuthor,
  ClientHistoryEvent,
  ClientHistoryItem,
} from "@/server/services/clients.service";

import { DetailCard } from "./detail-card";
import { enumKey } from "@/i18n/keys";

/** "Storico del percorso" (A-04): ogni evento con data, ora e autore. */
export function ClientHistory({ items }: { items: ClientHistoryItem[] }) {
  const t = useTranslations("clients.history");
  const tc = useTranslations("clients");
  const tCommon = useTranslations("common");
  const format = useFormatter();

  function title(event: ClientHistoryEvent): string {
    switch (event.type) {
      case "invite_sent":
        return t(`events.inviteSent.${event.purpose}`);
      case "phase_changed": {
        const to = event.to ? tc(`phase.${enumKey(event.to)}`) : "—";
        return event.from
          ? t("events.phaseChanged", { from: tc(`phase.${enumKey(event.from)}`), to })
          : t("events.phaseSet", { to });
      }
      case "coach_changed": {
        const name = event.removed ? t("events.noCoach") : event.coachName || "—";
        return event.topic
          ? t("events.coachChangedTopic", { topic: event.topic, name })
          : t("events.coachChanged", { name });
      }
      case "details_updated":
        return event.fields.length
          ? t("events.detailsUpdatedFields", {
              fields: format.list(event.fields.map((field) => t(`fields.${enumKey(field)}`))),
            })
          : t("events.detailsUpdated");
      case "module_unlocked":
      case "module_locked": {
        const key = event.type === "module_unlocked" ? "moduleUnlocked" : "moduleLocked";
        return event.moduleTitle
          ? t(`events.${key}Named`, { module: event.moduleTitle })
          : t(`events.${key}`);
      }
      default:
        return t(`events.${enumKey(event.type)}`);
    }
  }

  function author(value: ClientHistoryAuthor): string {
    if (value.kind === "person") return value.name || tCommon("unnamed");
    return t(`authors.${value.kind}`);
  }

  return (
    <DetailCard title={t("title")}>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 text-base text-muted-foreground">
          <History aria-hidden className="size-4" />
          {t("empty")}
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
                <span className="text-base text-foreground">{title(item.event)}</span>
                <span className="text-sm text-muted-foreground">
                  {t.rich("meta", {
                    author: author(item.author),
                    time: () => (
                      <time dateTime={item.at}>
                        {format.dateTime(new Date(item.at), "dateTime")}
                      </time>
                    ),
                  })}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </DetailCard>
  );
}
