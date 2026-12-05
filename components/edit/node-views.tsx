"use client";

import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { GripVertical, ImagePlus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Block, ImageRef, Inline } from "@/lib/doc/model";
import { inlineText } from "@/lib/doc/model";
import type { LockedBlock } from "@/lib/doc/tiptap";
import { cn } from "@/lib/utils";
import { Formula, InlineContent, WikiContent } from "@/components/wiki-content";
import { usePictureUpload } from "@/components/edit/picture-upload";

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
        <span contentEditable={false} className="absolute left-0 top-full z-30 mt-1 block w-[min(20rem,80vw)] rounded-lg border border-border bg-card p-3 text-sm font-normal not-italic text-foreground shadow-float">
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

export function MathView({ node }: ReactNodeViewProps) {
  return (
    <NodeViewWrapper as="span" contentEditable={false}>
      <Formula node={node.attrs.node} />
    </NodeViewWrapper>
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
 * Pictures, tables and videos: shown as they look, and can be moved or
 * removed, not changed. Two exceptions, where the page can take uploads
 * (components/edit/picture-upload.tsx): new pictures can be added to a
 * gallery, and a picture uploaded in the editor gets a caption field.
 */
export function LockedView({ node, deleteNode, updateAttributes, selected, editor }: ReactNodeViewProps) {
  const block = node.attrs.block as LockedBlock | null;
  const upload = usePictureUpload();
  if (!block) return <NodeViewWrapper />;
  const video = block.type === "youtube" || block.type === "vimeo" || block.type === "sketchfab";
  const address =
    block.type === "youtube" ? `youtu.be/${block.id}` : block.type === "vimeo" ? `vimeo.com/${block.id}` : block.type === "sketchfab" ? `sketchfab.com/models/${block.id}` : null;
  return (
    <NodeViewWrapper className={cn("not-prose group relative my-5 rounded-xl border border-border bg-card", selected && editor.isFocused && "ring-2 ring-accent")}>
      <div contentEditable={false} className="flex items-center gap-2 border-b border-border px-2 py-1.5 text-xs text-muted-foreground">
        {editor.isEditable ? (
          <span data-drag-handle draggable className="grid size-7 cursor-grab place-items-center rounded hover:bg-muted active:cursor-grabbing" title="Dra for å flytte" aria-label="Dra for å flytte">
            <GripVertical className="size-4" aria-hidden />
          </span>
        ) : null}
        <span className="font-semibold text-ink">{LOCKED_LABEL[block.type]}</span>
        {editor.isEditable && upload && block.type === "gallery" ? (
          <button
            type="button"
            onClick={() => upload.open({ kind: "gallery", append: (images) => updateAttributes({ block: { ...block, images: [...block.images, ...images] } }) })}
            className="ml-auto inline-flex h-7 items-center gap-1 rounded px-2 font-semibold text-link hover:bg-muted"
          >
            <ImagePlus className="size-3.5" aria-hidden />
            Legg til bilder
          </button>
        ) : null}
        {editor.isEditable ? (
          <button type="button" onClick={deleteNode} className={cn("inline-flex h-7 items-center gap-1 rounded px-2 font-semibold text-danger-ink hover:bg-danger-soft", !(upload && block.type === "gallery") && "ml-auto")}>
            <Trash2 className="size-3.5" aria-hidden />
            Fjern
          </button>
        ) : null}
      </div>
      {/* flow-root: a thumbnail floats right in the text; the card has to hold it, or it spills over the text below. */}
      <div contentEditable={false} className="pointer-events-none flow-root select-none p-3">
        {video ? <p className="text-sm text-muted-foreground">{address}</p> : <WikiContent blocks={[block as Block]} className="prose-sm" />}
      </div>
      {editor.isEditable && block.type === "image" && block.image.upload ? (
        <UploadCaption block={block} onChange={(image) => updateAttributes({ block: { ...block, image } })} />
      ) : null}
    </NodeViewWrapper>
  );
}

/**
 * The caption of a picture uploaded in the editor, as plain text. The field
 * keeps what is typed (spaces and caret included); the picture gets it
 * tidied, with no caption when left empty.
 */
function UploadCaption({ block, onChange }: { block: Extract<LockedBlock, { type: "image" }>; onChange: (image: ImageRef) => void }) {
  const [text, setText] = useState(() => inlineText(block.image.caption ?? []));
  return (
    <label contentEditable={false} className="flex items-center gap-2 border-t border-border px-3 py-2 text-xs font-semibold text-ink">
      Bildetekst
      <input
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          const tidy = event.target.value.replace(/\s+/g, " ").trim();
          const image = { ...block.image };
          if (tidy) image.caption = [{ t: "text", v: tidy }];
          else delete image.caption;
          onChange(image);
        }}
        maxLength={300}
        placeholder="Hva viser bildet?"
        className="h-8 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm font-normal text-foreground focus:border-ring focus:outline-none"
      />
    </label>
  );
}
