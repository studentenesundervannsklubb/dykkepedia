"use client";

import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { Bold, Film, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Quote, Redo2, Undo2 } from "lucide-react";
import { type ReactNode, useEffect, useId, useState } from "react";
import type { PageKind } from "@/lib/content/types";
import type { LinkKind } from "@/lib/doc/model";
import { videoFromUrl } from "@/lib/doc/edit-state";
import { cn } from "@/lib/utils";
import { noteFromText } from "@/components/edit/node-views";

export type PageTitle = { slug: string; title: string };

type Panel = "link" | "note" | "video" | null;

/** Keeps the text box's selection when a toolbar button is pressed. */
const keepSelection = (event: React.MouseEvent) => event.preventDefault();

function ToolButton({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onMouseDown={keepSelection}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={label}
      aria-label={label}
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-md text-ink transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-35",
        active && "bg-ink text-white hover:bg-ink/90"
      )}
    >
      {children}
    </button>
  );
}

const lookupKey = (value: string) => value.replaceAll("_", " ").replace(/\s+/g, " ").trim().toLocaleLowerCase("nb-NO");

/** What a typed link target means: a page on the site, a web address, or nothing yet. */
function readTarget(text: string, titles: Map<string, PageTitle>): { kind: LinkKind; href: string; hint: string } | null {
  const value = text.trim();
  if (!value) return null;
  const page = titles.get(lookupKey(value));
  if (page) return { kind: "page", href: page.slug, hint: `Lenker til siden «${page.title}».` };
  if (/^(https?:\/\/|mailto:|tel:)/i.test(value)) return { kind: "external", href: value, hint: "Lenker ut av Dykkepedia." };
  if (/^www\.|^[^\s/]+\.(no|com|org|net|se|dk|de|uk|info|eu)(\/|$)/i.test(value)) return { kind: "external", href: `https://${value}`, hint: `Lenker til https://${value}` };
  return { kind: "page", href: value, hint: `Ingen side heter «${value}». Lenken blir vanlig tekst når du lagrer.` };
}

/** `onPicture`: where pictures can be uploaded into the text, opens the upload for the text being written in. */
export function Toolbar({ editor, kind, line, titles, onPicture, className }: { editor: Editor | null; kind: PageKind; line: boolean; titles: PageTitle[]; onPicture?: () => void; className?: string }) {
  const ids = { input: useId(), list: useId() };
  const [panel, setPanel] = useState<Panel>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [titleMap] = useState(() => new Map(titles.map((page) => [lookupKey(page.title), page])));

  const state = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      current
        ? {
            bold: current.isActive("bold"),
            italic: current.isActive("italic"),
            link: current.isActive("link"),
            bullet: current.isActive("bulletList"),
            ordered: current.isActive("orderedList"),
            h2: current.isActive("heading", { level: 2 }),
            h3: current.isActive("heading", { level: 3 }),
            undo: current.can().undo(),
            redo: current.can().redo(),
          }
        : null,
  });

  // A different text box got focus: close what was open for the last one.
  useEffect(() => {
    setPanel(null);
  }, [editor]);

  const open = (next: Panel) => {
    if (!editor) return;
    setError(null);
    if (next === "link") {
      const attrs = editor.getAttributes("link") as { kind?: LinkKind; href?: string };
      const page = attrs.kind === "page" ? titles.find((item) => item.slug === attrs.href) : undefined;
      setValue(page?.title ?? attrs.href ?? "");
    } else setValue("");
    setPanel(panel === next ? null : next);
  };

  const apply = () => {
    if (!editor) return;
    const chain = editor.chain().focus();
    if (panel === "link") {
      const target = readTarget(value, titleMap);
      if (!target) {
        chain.extendMarkRange("link").unsetLink().run();
      } else if (editor.state.selection.empty && !editor.isActive("link")) {
        const text = target.kind === "page" ? (titles.find((item) => item.slug === target.href)?.title ?? value.trim()) : value.trim();
        chain.insertContent({ type: "text", text, marks: [{ type: "link", attrs: { kind: target.kind, href: target.href } }] }).insertContent(" ").run();
      } else {
        chain.extendMarkRange("link").setMark("link", { kind: target.kind, href: target.href }).run();
      }
    } else if (panel === "note") {
      if (!value.trim()) return setError("Skriv hvor opplysningen kommer fra.");
      chain.insertContent({ type: "footnote", attrs: { content: noteFromText(value) } }).run();
    } else if (panel === "video") {
      const video = videoFromUrl(value);
      if (!video) return setError("Lim inn en adresse fra YouTube eller Vimeo.");
      chain.insertContent({ type: "locked", attrs: { block: video } }).run();
    }
    setPanel(null);
  };

  const target = panel === "link" ? readTarget(value, titleMap) : null;
  const run = (command: (editor: Editor) => void) => () => editor && command(editor);
  const off = !editor;

  return (
    <div className={className}>
      <div className="no-scrollbar flex items-center gap-0.5 overflow-x-auto py-1 sm:flex-wrap" role="toolbar" aria-label="Formatering">
        <ToolButton label="Fet (⌘B)" active={state?.bold} disabled={off} onClick={run((e) => e.chain().focus().toggleBold().run())}>
          <Bold className="size-4" aria-hidden />
        </ToolButton>
        <ToolButton label="Kursiv (⌘I)" active={state?.italic} disabled={off} onClick={run((e) => e.chain().focus().toggleItalic().run())}>
          <Italic className="size-4" aria-hidden />
        </ToolButton>
        <ToolButton label="Lenke" active={state?.link || panel === "link"} disabled={off} onClick={() => open("link")}>
          <Link2 className="size-4" aria-hidden />
        </ToolButton>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden />
        {kind === "article" ? (
          <ToolButton label="Overskrift" active={state?.h2} disabled={off || line} onClick={run((e) => e.chain().focus().toggleHeading({ level: 2 }).run())}>
            <Heading2 className="size-4" aria-hidden />
          </ToolButton>
        ) : null}
        <ToolButton label="Underoverskrift" active={state?.h3} disabled={off || line} onClick={run((e) => e.chain().focus().toggleHeading({ level: 3 }).run())}>
          <Heading3 className="size-4" aria-hidden />
        </ToolButton>
        <ToolButton label="Punktliste" active={state?.bullet} disabled={off || line} onClick={run((e) => e.chain().focus().toggleBulletList().run())}>
          <List className="size-4" aria-hidden />
        </ToolButton>
        <ToolButton label="Nummerert liste" active={state?.ordered} disabled={off || line} onClick={run((e) => e.chain().focus().toggleOrderedList().run())}>
          <ListOrdered className="size-4" aria-hidden />
        </ToolButton>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden />
        <ToolButton label="Kilde (fotnote)" active={panel === "note"} disabled={off} onClick={() => open("note")}>
          <Quote className="size-4" aria-hidden />
        </ToolButton>
        <ToolButton label="Video fra YouTube eller Vimeo" active={panel === "video"} disabled={off || line} onClick={() => open("video")}>
          <Film className="size-4" aria-hidden />
        </ToolButton>
        {onPicture ? (
          <ToolButton label="Bilde" disabled={off || line} onClick={onPicture}>
            <ImagePlus className="size-4" aria-hidden />
          </ToolButton>
        ) : null}
        <span className="mx-1 h-6 w-px bg-border" aria-hidden />
        <ToolButton label="Angre (⌘Z)" disabled={!state?.undo} onClick={run((e) => e.chain().focus().undo().run())}>
          <Undo2 className="size-4" aria-hidden />
        </ToolButton>
        <ToolButton label="Gjør om (⇧⌘Z)" disabled={!state?.redo} onClick={run((e) => e.chain().focus().redo().run())}>
          <Redo2 className="size-4" aria-hidden />
        </ToolButton>
        {off ? <span className="ml-2 whitespace-nowrap text-xs text-muted-foreground">Klikk i en tekst for å formatere</span> : null}
      </div>

      {panel ? (
        <form
          className="border-t border-border px-3 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            apply();
          }}
        >
          <label htmlFor={ids.input} className="block text-xs font-semibold text-ink">
            {panel === "link" ? "Lenke til en side på Dykkepedia, eller en nettadresse" : panel === "note" ? "Kilde: bok, nettside eller person" : "Adresse til videoen"}
          </label>
          <div className="mt-1 flex flex-wrap gap-2">
            <input
              id={ids.input}
              autoFocus
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setError(null);
              }}
              list={panel === "link" ? ids.list : undefined}
              placeholder={panel === "link" ? "Gulen, eller https://…" : panel === "note" ? "Skipsforlis i Bergensleden, s. 122" : "https://youtu.be/…"}
              className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm focus:border-ring focus:outline-none"
            />
            {panel === "link" ? (
              <datalist id={ids.list}>
                {value.trim().length >= 2
                  ? titles
                      .filter((page) => lookupKey(page.title).includes(lookupKey(value)))
                      .slice(0, 12)
                      .map((page) => <option key={page.slug} value={page.title} />)
                  : null}
              </datalist>
            ) : null}
            <button type="submit" className="h-9 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground">
              {panel === "link" && !value.trim() ? "Fjern lenken" : panel === "link" ? "Lenk" : "Sett inn"}
            </button>
            <button type="button" onClick={() => setPanel(null)} className="h-9 rounded-md px-2 text-sm font-semibold hover:bg-muted">
              Avbryt
            </button>
          </div>
          {error ? (
            <p role="alert" className="mt-1 text-xs text-danger-ink">
              {error}
            </p>
          ) : target ? (
            <p className={cn("mt-1 text-xs", target.hint.startsWith("Ingen") ? "text-warn-ink" : "text-muted-foreground")}>{target.hint}</p>
          ) : panel === "note" ? (
            <p className="mt-1 text-xs text-muted-foreground">Kilden settes inn der markøren står, og vises nederst på siden.</p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
