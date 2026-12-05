"use client";

/**
 * Parts of the page every kind edits the same way: the text in its fixed
 * sections, and the page's picture with its caption.
 */
import { ImageOff, RotateCcw } from "lucide-react";
import { SECTION_OUTLINES } from "@/lib/doc/page-doc";
import { mediaUrl } from "@/lib/media-url";
import { cn } from "@/lib/utils";
import { MediaImage } from "@/components/media-image";
import { heroFrame } from "@/components/detail/parts";
import { EDITABLE, LineField, useEdit } from "@/components/edit/edit-context";
import { TextEditor } from "@/components/edit/text-editor";

const TALK_PLACEHOLDER = "Skriv det første innlegget her.";

/**
 * The page's text, one editor per section under its fixed heading, styled as
 * the page shows it. An empty section's heading is greyed: it is left out of
 * the page until something is written in it.
 */
export function SectionsEditor({ talk = false, className }: { talk?: boolean; className?: string }) {
  const { kind, initial, registry, empty } = useEdit();
  const outline = SECTION_OUTLINES[kind];
  return (
    <div className={cn("space-y-10", className)}>
      {outline.map((section) => {
        const id = `section:${section.key}`;
        const isEmpty = empty.has(id);
        return (
          <section key={section.key} aria-label={section.title || (talk ? "Diskusjon" : "Tekst")}>
            {section.title ? (
              <h2 className={cn("mb-3 font-display text-2xl font-bold leading-tight tracking-[-0.015em]", isEmpty ? "text-muted-foreground/70" : "text-ink")}>{section.title}</h2>
            ) : null}
            <div className={cn(EDITABLE, "-mx-3")}>
              <TextEditor
                id={id}
                kind={kind}
                variant="section"
                content={initial.get(id)}
                placeholder={talk ? TALK_PLACEHOLDER : section.hint}
                label={talk ? "Diskusjon" : section.title || "Tekst"}
                registry={registry}
              />
            </div>
          </section>
        );
      })}
    </div>
  );
}

/**
 * The page's picture where the page shows it, in the title band and the
 * same shape (components/detail/parts.tsx `heroFrame`): it can be removed
 * (or kept after all), and its caption edited under it.
 */
export function HeroEditor() {
  const { draft, update, baseImage } = useEdit();
  if (!baseImage) return null;
  const src = mediaUrl(baseImage.src);
  const frame = heroFrame(baseImage);
  const kept = draft.keepImage;
  const imageClass = cn(frame.imageClass, !kept && "opacity-30 grayscale");
  return (
    // A framed picture can be small; its caption field gets room of its own.
    <figure className={frame.figureClass} style={frame.fit === "wide" ? undefined : { width: Math.max(Number(frame.figureStyle?.width ?? 0), 288) }}>
      <div className={cn(frame.boxClass, frame.fit === "framed" && "max-w-full")} style={frame.fit === "wide" ? frame.boxStyle : frame.figureStyle}>
        {src ? (
          frame.fit === "wide" ? (
            <MediaImage src={src} alt={baseImage.alt} fill sizes={frame.sizes} className={imageClass} />
          ) : (
            <MediaImage src={src} alt={baseImage.alt} width={baseImage.width} height={baseImage.height} sizes={frame.sizes} className={imageClass} />
          )
        ) : null}
        <button
          type="button"
          onClick={() => update({ keepImage: !kept })}
          className="absolute right-2 top-2 inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card/95 px-2.5 text-xs font-semibold text-ink shadow-sm hover:bg-card"
        >
          {kept ? <ImageOff className="size-3.5" aria-hidden /> : <RotateCcw className="size-3.5" aria-hidden />}
          {kept ? "Fjern bildet" : "Behold bildet"}
        </button>
        {kept ? null : <p className="absolute inset-x-0 bottom-0 bg-card/90 px-3 py-2 text-sm font-semibold text-ink">Bildet fjernes når du lagrer.</p>}
      </div>
      {/* Hidden, not removed, while the picture is to be removed: keeping it after all brings the caption back as it was typed. */}
      <figcaption className={kept ? "mt-2" : "hidden"}>
        <LineField id="imageCaption" label="Bildetekst" hint="Hva viser bildet? Hvem tok det?" editorClassName="prose-sm text-muted-foreground [&_p]:leading-6" />
      </figcaption>
    </figure>
  );
}
