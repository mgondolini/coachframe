"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/user-avatar";
import { MENTIONS_MAX } from "@/lib/constants";
import { insertMention, keepMentions, type Mention, mentionQuery } from "@/lib/mentions";
import { cn } from "@/lib/utils";
import { searchMentionsAction } from "@/server/actions/posts.actions";
import type { MentionCandidate } from "@/server/services/posts.service";

type MentionTextareaProps = Omit<
  React.ComponentProps<"textarea">,
  "value" | "onChange" | "onKeyDown"
> & {
  id: string;
  value: string;
  onValueChange: (value: string) => void;
  /** Persone menzionate: restano solo quelle ancora nel testo. */
  mentions: Mention[];
  onMentionsChange: (mentions: Mention[]) => void;
  /** Invio senza Maiuscole (quando l'elenco è chiuso): per i commenti, che si inviano così. */
  onSubmitShortcut?: () => void;
};

/**
 * Campo di testo con le menzioni (B-05): scrivendo @ si apre l'elenco delle persone, filtrato
 * mentre si digita. Frecce per scegliere, Invio o Tab per inserire, Esc per chiudere.
 */
export function MentionTextarea({
  id,
  value,
  onValueChange,
  mentions,
  onMentionsChange,
  onSubmitShortcut,
  className,
  ...props
}: MentionTextareaProps) {
  const t = useTranslations("board.mentions");
  const listId = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [query, setQuery] = useState<{ start: number; query: string } | null>(null);
  const [results, setResults] = useState<MentionCandidate[]>([]);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState<number | null>(null);
  const full = mentions.length >= MENTIONS_MAX;
  const open = query !== null && dismissed !== query.start;
  const options = results.filter((person) => !mentions.some((m) => m.id === person.id));

  // Campo aperto già compilato (una risposta con la menzione): il cursore va in fondo.
  const autoFocus = props.autoFocus;
  useEffect(() => {
    const node = textarea.current;
    if (!autoFocus || !node) return;
    node.focus();
    node.setSelectionRange(node.value.length, node.value.length);
  }, [autoFocus]);

  // Ricerca con una breve attesa: una richiesta quando si smette di digitare.
  const search = query?.query;
  useEffect(() => {
    if (search === undefined || full) return;
    let stale = false;
    const timer = window.setTimeout(async () => {
      const result = await searchMentionsAction(search);
      if (stale || !result.ok) return;
      setResults(result.data);
      setActive(0);
    }, 150);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [search, full]);

  function update(next: string, caret: number) {
    onValueChange(next);
    onMentionsChange(keepMentions(next, mentions));
    setQuery(mentionQuery(next, caret));
  }

  function choose(person: MentionCandidate) {
    if (!query || !textarea.current) return;
    const caret = textarea.current.selectionStart ?? value.length;
    const next = insertMention(value, query.start, caret, person.name);
    onValueChange(next.body);
    onMentionsChange(keepMentions(next.body, [...mentions, { id: person.id, name: person.name }]));
    setQuery(null);
    setResults([]);
    requestAnimationFrame(() => {
      textarea.current?.focus();
      textarea.current?.setSelectionRange(next.caret, next.caret);
    });
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (open && options.length > 0 && !full) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive((current) => (current + step + options.length) % options.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        const person = options[active] ?? options[0];
        if (person) {
          event.preventDefault();
          choose(person);
          return;
        }
      }
    }
    if (open && event.key === "Escape") {
      event.preventDefault();
      setDismissed(query?.start ?? null);
      return;
    }
    if (onSubmitShortcut && event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      onSubmitShortcut();
    }
  }

  const showList = open && (full || options.length > 0);
  const activeId = showList && !full && options[active] ? `${listId}-${active}` : undefined;

  return (
    <div className="relative w-full">
      <Textarea
        {...props}
        ref={textarea}
        id={id}
        value={value}
        onChange={(event) => update(event.target.value, event.target.selectionStart)}
        onKeyDown={onKeyDown}
        onClick={(event) => setQuery(mentionQuery(value, event.currentTarget.selectionStart))}
        onBlur={() => window.setTimeout(() => setQuery(null), 150)}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={showList ? listId : undefined}
        aria-activedescendant={activeId}
        className={className}
      />
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={t("listLabel")}
          className="absolute inset-x-0 top-full z-30 mt-1 flex max-h-72 flex-col overflow-y-auto rounded-[14px] border bg-popover p-1 shadow-lg"
        >
          {full ? (
            <li role="option" aria-selected={false} aria-disabled className="px-3 py-2.5 text-sm">
              {t("max", { max: MENTIONS_MAX })}
            </li>
          ) : (
            options.map((person, index) => (
              <li
                key={person.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(person);
                }}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 py-1.5 text-base",
                  index === active && "bg-secondary",
                )}
              >
                <UserAvatar name={person.name} imageUrl={person.avatarUrl} className="size-8" />
                <span className="flex-1 font-medium">{person.name}</span>
                {person.isStaff ? (
                  <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-brand-foreground">
                    {t("coach")}
                  </span>
                ) : null}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
