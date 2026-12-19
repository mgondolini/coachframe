"use client";

import { EditorContent, type JSONContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Italic, Link2, List, ListOrdered, Redo2, Strikethrough, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VIDEO_NOTE_MAX_LENGTH } from "@/lib/constants";
import { normalizeLinkHref, plainTextLength, RICH_TEXT_LINK } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

type RichTextEditorProps = {
  labelId: string;
  /** Id del testo d'aiuto; il contatore ha id `${labelId}-contatore`. */
  describedBy: string;
  value: JSONContent | null;
  onChange: (value: JSONContent) => void;
  invalid?: boolean;
};

type Style = "text" | "title" | "subtitle";

/**
 * Editor della nota (A-10): Testo, Titolo, Sottotitolo, grassetto, corsivo, barrato, elenchi,
 * link, annulla e ripeti. Solo questi formati: il resto di StarterKit è spento.
 */
export function RichTextEditor({
  labelId,
  describedBy,
  value,
  onChange,
  invalid,
}: RichTextEditorProps) {
  const t = useTranslations("videos.dialog.editor");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [linkError, setLinkError] = useState(false);
  const linkInputId = useId();

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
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
    ],
    content: value ?? "",
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelId,
        "aria-describedby": `${describedBy} ${labelId}-contatore`,
        ...(invalid ? { "aria-invalid": "true" } : {}),
        class:
          "rich-text-editor min-h-32 px-3 py-2 text-base outline-none [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:min-h-[1lh] [&_ul]:list-disc [&_ul]:pl-6 [&_a]:text-brand [&_a]:underline [&>*+*]:mt-2",
      },
    },
    onUpdate: ({ editor: current }) => onChange(current.getJSON()),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      current
        ? {
            style: (current.isActive("heading", { level: 2 })
              ? "title"
              : current.isActive("heading", { level: 3 })
                ? "subtitle"
                : "text") as Style,
            bold: current.isActive("bold"),
            italic: current.isActive("italic"),
            strike: current.isActive("strike"),
            bulletList: current.isActive("bulletList"),
            orderedList: current.isActive("orderedList"),
            link: current.isActive("link"),
            canUndo: current.can().undo(),
            canRedo: current.can().redo(),
          }
        : null,
  });

  function setStyle(style: Style) {
    if (!editor) return;
    const chain = editor.chain().focus();
    if (style === "text") chain.setParagraph().run();
    else chain.setHeading({ level: style === "title" ? 2 : 3 }).run();
  }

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

  function removeLink() {
    editor?.chain().focus().extendMarkRange("link").unsetLink().run();
    setLinkOpen(false);
  }

  const count = plainTextLength(value);
  const disabled = !editor || !state;

  return (
    <div
      className={cn(
        "flex flex-col rounded-lg border border-input bg-card focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
        invalid && "border-destructive",
      )}
    >
      <div
        role="toolbar"
        aria-label={t("toolbar")}
        className="flex flex-wrap items-center gap-1 border-b p-1"
      >
        <label className="sr-only" htmlFor={`${labelId}-stile`}>
          {t("style")}
        </label>
        <select
          id={`${labelId}-stile`}
          value={state?.style ?? "text"}
          disabled={disabled}
          onChange={(event) => setStyle(event.target.value as Style)}
          className="h-11 rounded-md border border-input bg-card px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="text">{t("styles.text")}</option>
          <option value="title">{t("styles.title")}</option>
          <option value="subtitle">{t("styles.subtitle")}</option>
        </select>
        <ToolButton
          label={t("bold")}
          pressed={state?.bold}
          disabled={disabled}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold />
        </ToolButton>
        <ToolButton
          label={t("italic")}
          pressed={state?.italic}
          disabled={disabled}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic />
        </ToolButton>
        <ToolButton
          label={t("strike")}
          pressed={state?.strike}
          disabled={disabled}
          onClick={() => editor?.chain().focus().toggleStrike().run()}
        >
          <Strikethrough />
        </ToolButton>
        <ToolButton
          label={t("bulletList")}
          pressed={state?.bulletList}
          disabled={disabled}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List />
        </ToolButton>
        <ToolButton
          label={t("orderedList")}
          pressed={state?.orderedList}
          disabled={disabled}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered />
        </ToolButton>
        <ToolButton
          label={t("link")}
          pressed={state?.link}
          disabled={disabled}
          onClick={openLink}
          expanded={linkOpen}
        >
          <Link2 />
        </ToolButton>
        <ToolButton
          label={t("undo")}
          disabled={disabled || !state?.canUndo}
          onClick={() => editor?.chain().focus().undo().run()}
        >
          <Undo2 />
        </ToolButton>
        <ToolButton
          label={t("redo")}
          disabled={disabled || !state?.canRedo}
          onClick={() => editor?.chain().focus().redo().run()}
        >
          <Redo2 />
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
                // Invio e Esc qui riguardano il link, non la modale.
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyLink();
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  setLinkOpen(false);
                  editor?.commands.focus();
                }
              }}
              className="min-h-11 flex-1"
            />
            <Button type="button" className="min-h-11" onClick={applyLink}>
              {t("linkApply")}
            </Button>
            {state?.link ? (
              <Button type="button" variant="outline" className="min-h-11" onClick={removeLink}>
                {t("linkRemove")}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              onClick={() => {
                setLinkOpen(false);
                editor?.commands.focus();
              }}
            >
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
      <p
        id={`${labelId}-contatore`}
        className={cn(
          "self-end px-3 pb-2 text-sm tabular-nums",
          count > VIDEO_NOTE_MAX_LENGTH ? "font-medium text-destructive" : "text-muted-foreground",
        )}
      >
        {t("counter", { count, max: VIDEO_NOTE_MAX_LENGTH })}
      </p>
    </div>
  );
}

function ToolButton({
  label,
  pressed,
  expanded,
  disabled,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  expanded?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant={pressed ? "secondary" : "ghost"}
      size="icon"
      className="size-11"
      aria-label={label}
      title={label}
      aria-pressed={pressed === undefined ? undefined : pressed}
      aria-expanded={expanded}
      disabled={disabled}
      // Col mouse il cursore resta nella nota: si continua a scrivere senza perdere lettere.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
