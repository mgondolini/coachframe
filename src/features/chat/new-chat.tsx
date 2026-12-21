"use client";

import { ArrowLeft, Eye, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { useErrorText } from "@/i18n/use-error-text";
import { searchChatPeopleAction, startDirectChatAction } from "@/server/actions/chat.actions";
import type { ChatCandidate } from "@/server/services/chat.service";

import { notifyChatChanged } from "./chat-events";

type NewChatProps = { basePath: string; canStart: boolean; initial: ChatCandidate[] };

/**
 * "Nuova chat" (C-01): coach e partecipanti del percorso, con ricerca per nome. Con chi ha già
 * una chat si riapre quella: una sola chat diretta per coppia.
 */
export function NewChat({ basePath, canStart, initial }: NewChatProps) {
  const t = useTranslations("chat.new");
  const tc = useTranslations("chat.conversation");
  const errorText = useErrorText();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [people, setPeople] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const timer = window.setTimeout(async () => {
      const result = await searchChatPeopleAction(query);
      if (result.ok) setPeople(result.data);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query]);

  function start(person: ChatCandidate) {
    setError(null);
    startTransition(async () => {
      const result = await startDirectChatAction(person.id);
      if (!result.ok) return setError(errorText(result.error) ?? null);
      notifyChatChanged();
      router.push(result.data);
    });
  }

  const coaches = people.filter((person) => person.isStaff);
  const participants = people.filter((person) => !person.isStaff);

  return (
    <section aria-labelledby="nuova-chat-titolo" className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 border-b bg-card px-2 py-2.5 sm:px-4">
        <Button asChild variant="ghost" size="icon" className="size-11 shrink-0 lg:hidden">
          <Link href={basePath} aria-label={tc("back")}>
            <ArrowLeft aria-hidden className="size-5" />
          </Link>
        </Button>
        <h2 id="nuova-chat-titolo" className="text-lg font-semibold">
          {t("title")}
        </h2>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        {!canStart ? (
          <p className="flex items-start gap-3 rounded-[20px] border border-brand/20 bg-secondary px-4 py-3 text-base">
            <Eye aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
            {t("cannotStart")}
          </p>
        ) : (
          <>
            <p className="text-base text-muted-foreground">{t("description")}</p>
            <label className="flex min-h-11 items-center gap-2 rounded-[14px] border border-input bg-card px-3 focus-within:ring-3 focus-within:ring-ring/50">
              <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="sr-only">{t("searchLabel")}</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("searchPlaceholder")}
                className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
            </label>
            {error ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            ) : null}
            {people.length === 0 ? (
              <p className="text-base text-muted-foreground">{t("empty")}</p>
            ) : null}
            <PeopleSection
              title={t("coaches")}
              people={coaches}
              basePath={basePath}
              pending={pending}
              onStart={start}
            />
            <PeopleSection
              title={t("participants")}
              people={participants}
              basePath={basePath}
              pending={pending}
              onStart={start}
            />
          </>
        )}
      </div>
    </section>
  );
}

function PeopleSection({
  title,
  people,
  basePath,
  pending,
  onStart,
}: {
  title: string;
  people: ChatCandidate[];
  basePath: string;
  pending: boolean;
  onStart: (person: ChatCandidate) => void;
}) {
  const t = useTranslations("chat.new");
  if (people.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-bold tracking-wide text-muted-foreground uppercase">{title}</h3>
      <ul className="overflow-hidden rounded-[20px] border bg-card">
        {people.map((person) => (
          <li
            key={person.id}
            className="flex min-h-16 items-center gap-3 border-b px-4 py-2 last:border-b-0"
          >
            <UserAvatar name={person.name} imageUrl={person.avatarUrl} className="size-11" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-semibold">{person.name}</span>
              {person.conversationId ? (
                <span className="text-sm text-muted-foreground">{t("existing")}</span>
              ) : null}
            </span>
            {person.conversationId ? (
              <Button asChild variant="outline" className="min-h-11">
                <Link
                  href={`${basePath}/${person.conversationId}`}
                  aria-label={t("writeTo", { name: person.name })}
                >
                  {t("write")}
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={pending}
                aria-label={t("writeTo", { name: person.name })}
                onClick={() => onStart(person)}
              >
                {t("write")}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
