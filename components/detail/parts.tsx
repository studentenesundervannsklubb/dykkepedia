import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { ImageInfo } from "@/lib/content/types";
import type { Inline } from "@/lib/doc/model";
import { mediaUrl } from "@/lib/media-url";
import { cn } from "@/lib/utils";
import { InlineContent } from "@/components/wiki-content";
import { MediaImage } from "@/components/media-image";

export function Breadcrumbs({ items }: { items: Array<{ href: string; label: string }> }) {
  return (
    <nav aria-label="Brødsmulesti" className="text-sm text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {items.map((item, index) => (
          <li key={item.href} className="inline-flex items-center gap-1.5">
            {index > 0 ? (
              <span aria-hidden className="text-border">
                /
              </span>
            ) : null}
            <Link href={item.href} className="hover:text-foreground hover:underline">
              {item.label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function HeroImage({
  image,
  caption,
  preload = true,
  sizes = "(min-width: 1024px) 760px, 100vw",
}: {
  image: ImageInfo;
  caption: Inline[] | null;
  preload?: boolean;
  sizes?: string;
}) {
  const src = mediaUrl(image.src);
  if (!src) return null;
  // Photos fill the frame; logos, maps and tall or square pictures are shown whole and never enlarged past their size.
  const photo = image.width / image.height >= 1.25;
  return (
    <figure>
      <a href={src} data-lightbox data-width={image.width} data-height={image.height} className="relative block aspect-[3/2] overflow-hidden rounded-xl bg-muted sm:aspect-[16/9]">
        <MediaImage
          src={src}
          alt={image.alt}
          fill
          preload={preload}
          sizes={sizes}
          className={photo ? "object-cover" : "object-scale-down p-2"}
        />
      </a>
      {caption && caption.length > 0 ? (
        <figcaption className="mt-2 text-sm text-muted-foreground [&_a]:text-link [&_a]:underline">
          <InlineContent nodes={caption} />
        </figcaption>
      ) : null}
    </figure>
  );
}

/** Narrowest crop of a wide hero, by screen: phone, tablet, desktop. A wider picture is shown whole. */
const HERO_RATIO = { base: 3 / 2, sm: 2, lg: 21 / 9 };
/** A framed picture beside the title is at most this wide and tall (CSS px), and never larger than its own size. */
const FRAMED_MAX = { width: 440, height: 352 };

/**
 * How a page's lead picture sits in the title band. A landscape photo big
 * enough to fill the band without being enlarged goes across it ("wide");
 * anything smaller, square or upright (most of the archive's pictures,
 * logos, maps) is shown whole beside the title ("framed").
 */
export function heroFit(image: ImageInfo): "wide" | "framed" {
  return image.width >= 1000 && image.width / image.height >= 1.25 ? "wide" : "framed";
}

/**
 * A page's lead picture in its title band (see `heroFit`), opening enlarged
 * like every picture on the page. Always loaded first: it is the top of the page.
 */
export function PageHero({ image, caption, className }: { image: ImageInfo; caption: Inline[] | null; className?: string }) {
  const src = mediaUrl(image.src);
  if (!src) return null;
  const ratio = image.width / image.height;
  const captionNode =
    caption && caption.length > 0 ? (
      <figcaption className="mt-2 text-sm leading-5 text-muted-foreground [&_a]:text-link [&_a]:underline">
        <InlineContent nodes={caption} />
      </figcaption>
    ) : null;

  if (heroFit(image) === "wide") {
    const crop = {
      "--hero-base": Math.max(ratio, HERO_RATIO.base),
      "--hero-sm": Math.max(ratio, HERO_RATIO.sm),
      "--hero-lg": Math.max(ratio, HERO_RATIO.lg),
      maxWidth: image.width,
    } as CSSProperties;
    return (
      <figure className={cn("min-w-0", className)}>
        <a
          href={src}
          data-lightbox
          data-width={image.width}
          data-height={image.height}
          style={crop}
          className="relative -mx-4 block aspect-[var(--hero-base)] overflow-hidden bg-muted sm:mx-0 sm:aspect-[var(--hero-sm)] sm:rounded-2xl lg:aspect-[var(--hero-lg)] lg:max-h-[min(30rem,60vh)]"
        >
          <MediaImage src={src} alt={image.alt} fill preload sizes="(min-width: 1152px) 1104px, 100vw" className="object-cover" />
        </a>
        {captionNode}
      </figure>
    );
  }

  // Shown whole at no more than its own size, on a white mount like a print.
  const width = Math.round(Math.min(image.width, FRAMED_MAX.width, FRAMED_MAX.height * ratio));
  return (
    <figure className={cn("max-w-full shrink-0", className)} style={{ width }}>
      <a href={src} data-lightbox data-width={image.width} data-height={image.height} className="block rounded-xl bg-card p-1.5 shadow-panel ring-1 ring-ink/5">
        <MediaImage src={src} alt={image.alt} width={image.width} height={image.height} preload sizes={`${width}px`} className="block h-auto w-full rounded-lg bg-muted" />
      </a>
      {captionNode}
    </figure>
  );
}

/** One cell in the key-facts grid. */
export function KeyFact({ label, children, detail, muted }: { label: ReactNode; children: ReactNode; detail?: ReactNode; muted?: boolean }) {
  return (
    <div className="bg-card px-4 py-3">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 text-[15px] font-semibold leading-6", muted ? "text-muted-foreground" : "text-ink")}>{children}</dd>
      {detail ? <dd className="mt-0.5 text-xs leading-5 text-muted-foreground [&_a]:text-link [&_a]:underline">{detail}</dd> : null}
    </div>
  );
}

export function SectionHeading({ id, children, className }: { id?: string; children: ReactNode; className?: string }) {
  return (
    <h2 id={id} className={cn("scroll-mt-20 font-display text-2xl font-bold tracking-tight text-ink", className)}>
      {children}
    </h2>
  );
}

/** A small titled box for the sidebar. */
export function SideCard({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-border bg-card p-4", className)}>
      <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function FactTable({ title, rows }: { title: string; rows: Array<{ key: string; label: string; value: Inline[] }> }) {
  if (rows.length === 0) return null;
  return (
    <section>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <dl className="mt-2 divide-y divide-border border-y border-border text-sm">
        {rows.map((row) => (
          <div key={row.key} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2">
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="text-foreground [&_a]:text-link [&_a]:underline">
              <InlineContent nodes={row.value} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
