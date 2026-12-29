"use client";

import { Placeholder } from "@tiptap/extensions";
import { EditorContent, type Editor, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Italic, Link2, List } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/user-avatar";
import { ToolButton } from "@/features/videos/rich-text-editor";
import { MENTIONS_MAX } from "@/lib/constants";
import { type Mention, mentionQuery } from "@/lib/mentions";
import type { PostDoc } from "@/lib/post-doc";
import { normalizeLinkHref, RICH_TEXT_LINK } from "@/lib/rich-text";
import { cn } from "@/lib/utils";
import { searchMentionsAction } from "@/server/actions/posts.actions";
import type { MentionCandidate } from "@/server/services/posts.service";

type PostEditorProps = {
  id: string;
  /** Nome accessibile del campo (es. "Scrivi un post"). */
  label: string;
  describedBy?: string;
  placeholder?: string;
  initialDoc: PostDoc | null;
  onChange: (doc: PostDoc) => void;
  mentions: Mention[];
  /** Persona scelta dall'elenco delle menzioni. */
  onMention: (mention: Mention) => void;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  /**
   * Sotto i 768 px, riquadro chiuso: solo il campo su una riga (48 px), senza la barra di
   * formattazione, che torna al tocco.
   */
  collapsed?: boolean;
};

/** Menzione che si sta scrivendo nel paragrafo del cursore, con le posizioni nel documento. */
function currentMention(editor: Editor): { from: number; to: number; query: string } | null {
  const { selection } = editor.state;
  if (!selection.empty) return null;
  const { $from } = selection;
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
  const match = mentionQuery(before, before.length);
  if (!match) return null;
  return { from: $from.start() + match.start, to: $from.pos, query: match.query };
}

/**
 * Editor dei post (B-01, B-05): grassetto, corsivo, elenco puntato e link. Scrivendo @ si apre
 * l'elenco delle persone: frecce per scegliere, Invio o Tab per inserire, Esc per chiudere.
 */
export function PostEditor({
  id,
  label,
  describedBy,
  placeholder,
  initialDoc,
  onChange,
  mentions,
  onMention,
  invalid,
  disabled,
  className,
  collapsed = false,
}: PostEditorProps) {
  const t = useTranslations("board.editor");
  const tm = useTranslations("board.mentions");
  const listId = useId();
  const linkInputId = useId();
  const [query, setQuery] = useState<{ from: number; to: number; query: string } | null>(null);
  const [results, setResults] = useState<MentionCandidate[]>([]);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState<number | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [linkError, setLinkError] = useState(false);
  const full = mentions.length >= MENTIONS_MAX;
  const open = query !== null && dismissed !== query.from;
  const options = results.filter((person) => !mentions.some((m) => m.id === person.id));
  const showList = open && (full || options.length > 0);
  const activeId = showList && !full && options[active] ? `${listId}-${active}` : undefined;

  // L'editor legge tastiera e scelta da qui: i valori cambiano dopo la sua creazione.
  const keys = useRef<(event: KeyboardEvent) => boolean>(() => false);

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        orderedList: false,
        strike: false,
        underline: false,
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: "https",
          protocols: ["http", "https", "mailto"],
          isAllowedUri: (url) => RICH_TEXT_LINK.test(url),
          HTMLAttributes: { target: "_blank", rel: "noopener noreferrer" },
        },
      }),
      Placeholder.configure({ placeholder: placeholder ?? "" }),
    ],
    content: initialDoc ?? "",
    editorProps: {
      attributes: {
        id,
        role: "combobox",
        "aria-multiline": "true",
        "aria-label": label,
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        ...(invalid ? { "aria-invalid": "true" } : {}),
        "aria-autocomplete": "list",
        class: cn(
          "post-editor min-h-24 px-3 py-2 text-base outline-none [&_a]:text-brand [&_a]:underline [&_p]:min-h-[1lh] [&_ul]:list-disc [&_ul]:pl-6 [&>*+*]:mt-2",
          className,
        ),
      },
      handleKeyDown: (_view, event) => keys.current(event),
    },
    onUpdate: ({ editor: current }) => {
      onChange(current.getJSON() as PostDoc);
      setQuery(currentMention(current));
    },
    onSelectionUpdate: ({ editor: current }) => setQuery(currentMention(current)),
    onBlur: () => window.setTimeout(() => setQuery(null), 150),
  });

  // Attributi della lista nel campo: cambiano mentre si scrive.
  useEffect(() => {
    if (!editor) return;
    editor.setOptions({
      editorProps: {
        ...editor.options.editorProps,
        attributes: {
          ...(editor.options.editorProps.attributes as Record<string, string>),
          "aria-expanded": String(showList),
          ...(showList ? { "aria-controls": listId } : {}),
          ...(activeId ? { "aria-activedescendant": activeId } : {}),
        },
      },
    });
  }, [editor, showList, listId, activeId]);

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

  function choose(person: MentionCandidate) {
    if (!editor || !query) return;
    editor
      .chain()
      .focus()
      .insertContentAt({ from: query.from, to: query.to }, `@${person.name} `)
      .run();
    onMention({ id: person.id, name: person.name });
    setQuery(null);
    setResults([]);
  }

  useEffect(() => {
    keys.current = (event) => {
      if (open && options.length > 0 && !full) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          const step = event.key === "ArrowDown" ? 1 : -1;
          setActive((current) => (current + step + options.length) % options.length);
          return true;
        }
        if (event.key === "Enter" || event.key === "Tab") {
          const person = options[active] ?? options[0];
          if (person) {
            choose(person);
            return true;
          }
        }
      }
      if (open && event.key === "Escape") {
        setDismissed(query?.from ?? null);
        return true;
      }
      return false;
    };
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      current
        ? {
            bold: current.isActive("bold"),
            italic: current.isActive("italic"),
            bulletList: current.isActive("bulletList"),
            link: current.isActive("link"),
          }
        : null,
  });

  function openLink() {
    if (!editor) return;
    setLinkValue((editor.getAttributes("link").href as string | undefined) ?? "");
    setLinkError(false);
    setLinkOpen(true);
  }

  function applyLink() {
    if (!editor) return;
    const href = normalizeLinkHref(linkValue);
    if (!href) {
      setLinkError(true);
      return;
    }
    const chain = editor.chain().focus().extendMarkRange("link");
    // Senza testo selezionato il link diventa il testo stesso.
    if (editor.state.selection.empty && !editor.isActive("link")) {
      chain
        .insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] })
        .run();
    } else {
      chain.setLink({ href }).run();
    }
    setLinkOpen(false);
  }

  function closeLink() {
    setLinkOpen(false);
    editor?.commands.focus();
  }

  const off = !editor || !state || disabled;

  return (
    <div
      className={cn(
        "relative flex w-full flex-col rounded-lg border border-input bg-card focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
        invalid && "border-destructive",
        collapsed &&
          "post-editor-collapsed max-md:[&_.post-editor]:min-h-0 max-md:[&_.post-editor]:py-[11px]",
      )}
    >
      <div
        role="toolbar"
        aria-label={t("toolbar")}
        className={cn(
          "flex flex-wrap items-center gap-1 border-b p-1",
          collapsed && "max-md:hidden",
        )}
      >
        <ToolButton
          label={t("bold")}
          pressed={state?.bold}
          disabled={off}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold />
        </ToolButton>
        <ToolButton
          label={t("italic")}
          pressed={state?.italic}
          disabled={off}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic />
        </ToolButton>
        <ToolButton
          label={t("bulletList")}
          pressed={state?.bulletList}
          disabled={off}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List />
        </ToolButton>
        <ToolButton
          label={t("link")}
          pressed={state?.link}
          disabled={off}
          onClick={openLink}
          expanded={linkOpen}
        >
          <Link2 />
        </ToolButton>
      </div>

      {linkOpen ? (
        <div className="flex flex-col gap-2 border-b bg-muted/50 p-2">
          <label htmlFor={linkInputId} className="text-sm font-medium">
            {t("linkLabel")}
          </label>
          <div className="flex flex-wrap gap-2">
            <Input
              id={linkInputId}
              type="url"
              inputMode="url"
              autoFocus
              value={linkValue}
              placeholder={t("linkPlaceholder")}
              aria-invalid={linkError ? true : undefined}
              aria-describedby={linkError ? `${linkInputId}-errore` : undefined}
              onChange={(event) => {
                setLinkValue(event.target.value);
                setLinkError(false);
              }}
              onKeyDown={(event) => {
                // Invio e Esc qui riguardano il link, non il modulo o la modale.
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyLink();
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  closeLink();
                }
              }}
              className="flex-1"
            />
            <Button type="button" onClick={applyLink}>
              {t("linkApply")}
            </Button>
            {state?.link ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  editor?.chain().focus().extendMarkRange("link").unsetLink().run();
                  setLinkOpen(false);
                }}
              >
                {t("linkRemove")}
              </Button>
            ) : null}
            <Button type="button" variant="ghost" onClick={closeLink}>
              {t("linkCancel")}
            </Button>
          </div>
          {linkError ? (
            <p id={`${linkInputId}-errore`} className="text-sm font-medium text-destructive">
              {t("linkInvalid")}
            </p>
          ) : null}
        </div>
      ) : null}

      <EditorContent editor={editor} />

      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={tm("listLabel")}
          className="absolute inset-x-0 top-full z-30 mt-1 flex max-h-72 flex-col overflow-y-auto rounded-[14px] border bg-popover p-1 shadow-lg"
        >
          {full ? (
            <li role="option" aria-selected={false} aria-disabled className="px-3 py-2.5 text-sm">
              {tm("max", { max: MENTIONS_MAX })}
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
                    {tm("coach")}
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
