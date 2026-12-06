"use client";

import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useLayoutEffect, useRef, useState } from "react";
import type { Block, Inline } from "@/lib/doc/model";
import { inlineText } from "@/lib/doc/model";
import type { LockedBlock } from "@/lib/doc/tiptap";
import { cn } from "@/lib/utils";
import { Formula, InlineContent, WikiContent } from "@/components/wiki-content";
import { BlockFrame, GalleryCard, ImageCard } from "@/components/edit/picture-cards";
import { FormulaField, useFormula } from "@/components/edit/formula-field";

/**
 * Keeps a popover that opens under something in the text inside the screen: it
 * starts at its anchor's left edge, and is moved left when that would take it
 * past the right edge (a formula or a source near the end of a line on a phone).
 */
function useKeepInView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.style.left = "";
    const rect = element.getBoundingClientRect();
    const right = document.documentElement.clientWidth - 8;
    // Moved by `left`, not a transform: Chrome counted a translated popover's first place in the page's width.
    if (rect.right > right) element.style.left = String(Math.max(8 - rect.left, right - rect.right)) + "px";
  });
  return ref;
}

/** A note typed as plain text; web addresses in it become links. */
export function noteFromText(text: string): Inline[] {
  const out: Inline[] = [];
  let rest = text.trim().replace(/\s+/g, " ");
  const url = /https?:\/\/[^\s<>"]+[^\s<>".,;:!?)]/;
  while (rest) {
    const match = url.exec(rest);
    if (!match) {
      out.push({ t: "text", v: rest });
      break;
    }
    if (match.index > 0) out.push({ t: "text", v: rest.slice(0, match.index) });
    out.push({ t: "link", kind: "external", href: match[0], c: [{ t: "text", v: match[0] }] });
    rest = rest.slice(match.index + match[0].length);
  }
  return out;
}

/** True when a note is plain text and bare links, so editing it as text loses nothing. */
function plainNote(content: Inline[]) {
  return content.every((node) => node.t === "text" || (node.t === "link" && node.kind === "external" && inlineText(node.c) === node.href));
}

export function FootnoteView({ node, updateAttributes, deleteNode, selected, editor }: ReactNodeViewProps) {
  const content = (node.attrs.content ?? []) as Inline[];
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(() => inlineText(content));
  const editable = plainNote(content);
  const popover = useKeepInView<HTMLSpanElement>();
  return (
    <NodeViewWrapper as="span" className="relative">
      <button
        type="button"
        contentEditable={false}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        title={inlineText(content)}
        className={cn(
          "mx-0.5 inline-flex h-[1.1rem] items-center rounded bg-accent/15 px-1 align-super text-[11px] font-semibold leading-none text-link hover:bg-accent/25",
          selected && "ring-2 ring-accent"
        )}
      >
        kilde
      </button>
      {open ? (
        <span ref={popover} contentEditable={false} className="absolute left-0 top-full z-30 mt-1 block w-[min(20rem,80vw)] rounded-lg border border-border bg-card p-3 text-sm font-normal not-italic text-foreground shadow-float">
          {editable && editor.isEditable ? (
            <>
              <label className="block text-xs font-semibold text-muted-foreground">
                Kilde
                <textarea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  rows={3}
                  className="mt-1 block w-full resize-y rounded-md border border-border bg-background p-2 text-sm font-normal text-foreground focus:border-ring focus:outline-none"
                />
              </label>
              <span className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!text.trim()) deleteNode();
                    else updateAttributes({ content: noteFromText(text) });
                    setOpen(false);
                  }}
                  className="h-8 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground"
                >
                  Bruk
                </button>
                <button type="button" onClick={deleteNode} className="h-8 rounded-md px-2 text-xs font-semibold text-danger-ink hover:bg-danger-soft">
                  Fjern kilden
                </button>
                <button type="button" onClick={() => setOpen(false)} className="ml-auto h-8 rounded-md px-2 text-xs font-semibold hover:bg-muted">
                  Lukk
                </button>
              </span>
            </>
          ) : (
            <>
              <span className="block leading-6">
                <InlineContent nodes={content} />
              </span>
              <span className="mt-2 flex gap-2">
                <button type="button" onClick={deleteNode} className="h-8 rounded-md px-2 text-xs font-semibold text-danger-ink hover:bg-danger-soft">
                  Fjern kilden
                </button>
                <button type="button" onClick={() => setOpen(false)} className="ml-auto h-8 rounded-md px-2 text-xs font-semibold hover:bg-muted">
                  Lukk
                </button>
              </span>
            </>
          )}
        </span>
      ) : null}
    </NodeViewWrapper>
  );
}

type MathInline = Extract<Inline, { t: "math" }>;

/** A formula in the text: clicking it opens its LaTeX, with the formula as it will look. */
export function MathView({ node, updateAttributes, deleteNode, selected, editor }: ReactNodeViewProps) {
  const math = node.attrs.node as MathInline;
  const [open, setOpen] = useState(false);
  return (
    <NodeViewWrapper as="span" className="relative" contentEditable={false}>
      <button
        type="button"
        onClick={() => editor.isEditable && setOpen((value) => !value)}
        aria-expanded={open}
        title="Endre formelen"
        className={cn("rounded px-0.5 hover:bg-accent/15", selected && "ring-2 ring-accent")}
      >
        <Formula node={math} />
      </button>
      {open ? (
        <FormulaPopover
          tex={math.tex}
          onApply={(next) => {
            if (next.tex !== math.tex) updateAttributes({ node: next });
            setOpen(false);
          }}
          onRemove={deleteNode}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </NodeViewWrapper>
  );
}

function FormulaPopover({ tex, onApply, onRemove, onClose }: { tex: string; onApply: (node: MathInline) => void; onRemove: () => void; onClose: () => void }) {
  const formula = useFormula(tex);
  const popover = useKeepInView<HTMLSpanElement>();
  const apply = () => formula.node && onApply(formula.node);
  return (
    <span ref={popover} className="absolute left-0 top-full z-30 mt-1 block w-[min(24rem,85vw)] rounded-lg border border-border bg-card p-3 text-sm font-normal not-italic text-foreground shadow-float">
      <FormulaField formula={formula} autoFocus onSubmit={apply} />
      <span className="mt-2 flex gap-2">
        <button type="button" onClick={apply} disabled={!formula.node} className="h-8 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">
          Bruk
        </button>
        <button type="button" onClick={onRemove} className="h-8 rounded-md px-2 text-xs font-semibold text-danger-ink hover:bg-danger-soft">
          Fjern formelen
        </button>
        <button type="button" onClick={onClose} className="ml-auto h-8 rounded-md px-2 text-xs font-semibold hover:bg-muted">
          Lukk
        </button>
      </span>
    </span>
  );
}

const LOCKED_LABEL: Record<LockedBlock["type"], string> = {
  image: "Bilde",
  gallery: "Bildegalleri",
  table: "Tabell",
  pre: "Forhåndsformatert tekst",
  youtube: "YouTube-video",
  vimeo: "Vimeo-video",
  sketchfab: "3D-modell",
};

/**
 * The blocks in a text that are more than text: pictures and galleries are
 * edited in their cards (components/edit/picture-cards.tsx); videos,
 * preformatted text and a table with a caption are shown as they look, and
 * can be moved or removed. A table without one is edited in the text, cell
 * by cell (lib/doc/tiptap.ts).
 */
export function LockedView(props: ReactNodeViewProps) {
  const { node, deleteNode, selected, editor } = props;
  const block = node.attrs.block as LockedBlock | null;
  if (!block) return <NodeViewWrapper />;
  if (block.type === "image") return <ImageCard {...props} block={block} />;
  if (block.type === "gallery") return <GalleryCard {...props} block={block} />;
  const address =
    block.type === "youtube" ? `youtu.be/${block.id}` : block.type === "vimeo" ? `vimeo.com/${block.id}` : block.type === "sketchfab" ? `sketchfab.com/models/${block.id}` : null;
  return (
    <BlockFrame label={LOCKED_LABEL[block.type]} selected={selected} editor={editor} onRemove={deleteNode}>
      <div contentEditable={false} className="pointer-events-none flow-root select-none p-3">
        {address ? <p className="text-sm text-muted-foreground">{address}</p> : <WikiContent blocks={[block as Block]} className="prose-sm" />}
      </div>
    </BlockFrame>
  );
}
