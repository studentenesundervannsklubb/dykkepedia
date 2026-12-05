import { Pencil } from "lucide-react";
import Link from "next/link";
import type { ArticleSummary, EntryDetail } from "@/lib/content/types";
import { WikiContent } from "@/components/wiki-content";
import { Breadcrumbs, PageHero, heroFit } from "@/components/detail/parts";
import { PageFooter, withoutImage } from "@/components/detail/entry-view";
import { cn } from "@/lib/utils";
import { ChangedFacts } from "@/components/detail/diff-parts";
import type { FieldChange } from "@/lib/doc/diff";
import type { Version } from "@/lib/version";
import { TalkLink } from "@/components/detail/talk-view";

type Props = {
  page: EntryDetail;
  summary: ArticleSummary | null;
  preview?: boolean;
  /** A version from the history (with `preview`): the facts that changed against the version compared with. */
  changes?: FieldChange[];
  /** Every version of the page, newest first, for the changelog. */
  versions?: Version[];
  /** The page's discussion (components/detail/talk-view.tsx). */
  talk?: { slug: string; exists: boolean } | null;
};

export function ArticleView({ page, summary, preview = false, changes, versions, talk = null }: Props) {
  const headings = page.blocks.flatMap((block) => (block.type === "heading" && block.level <= 3 && block.diff !== "del" ? [{ id: block.id, text: block.text, level: block.level }] : []));
  const editHref = `/wiki/${encodeURIComponent(page.slug)}/rediger`;
  const theme = summary?.theme;
  const showToc = headings.length >= 3;
  const hero = page.image ? heroFit(page.image) : null;
  const imageChanged = changes?.some((change) => change.key === "image") ?? false;

  return (
    <article className="w-full pb-16">
      {/* The title band, as on place pages (components/detail/entry-view.tsx). */}
      <header className="title-band">
        <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-5 sm:px-6 sm:pt-6">
          <Breadcrumbs
            items={[
              { href: "/oversikt", label: "Oversikt" },
              { href: "/oversikt?vis=kunnskap", label: "Kunnskap" },
              ...(theme ? [{ href: `/oversikt?vis=kunnskap#${encodeURIComponent(theme)}`, label: theme }] : []),
            ]}
          />
          <div className={cn("mt-4 flex flex-col gap-x-12 gap-y-6", hero === "framed" && "lg:flex-row lg:items-end lg:justify-between")}>
            {page.image ? (
              <div className={cn("min-w-0", hero === "framed" && "lg:order-last", imageChanged && "diff-frame-ins rounded-xl")}>
                <PageHero image={page.image} caption={page.imageCaption} />
              </div>
            ) : null}
            <div className="min-w-0 max-w-3xl">
              <h1 className="text-balance break-words font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">{page.title}</h1>
              {preview ? null : (
                <p className="mt-5 flex flex-wrap gap-2">
                  {talk ? <TalkLink talk={talk} /> : null}
                  <Link href={editHref} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-ink no-underline hover:bg-muted">
                    <Pencil className="size-4" aria-hidden />
                    Rediger
                  </Link>
                </p>
              )}
            </div>
          </div>
        </div>
      </header>
      <div className={cn("mx-auto mt-8 w-full max-w-6xl px-4 sm:px-6", showToc && "grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_240px]")}>
        <div className="min-w-0 max-w-3xl">
          {showToc ? (
            <details className="mb-8 rounded-xl border border-border bg-card px-4 py-3 lg:hidden">
              <summary className="cursor-pointer text-sm font-semibold text-ink">Innhold</summary>
              <TocList headings={headings} />
            </details>
          ) : null}
          {changes ? <ChangedFacts changes={changes} className="mb-8" /> : null}
          <WikiContent blocks={withoutImage(page.blocks, page.image?.src)} className="[&>h2:first-child]:mt-0" />
          {preview ? null : (
            <div className="mt-12">
              <PageFooter page={page} versions={versions} />
            </div>
          )}
        </div>
        {showToc ? (
          <nav aria-label="Innhold" className="hidden lg:block">
            <div className="sticky top-20">
              <p className="text-sm font-semibold text-ink">Innhold</p>
              <TocList headings={headings} />
            </div>
          </nav>
        ) : null}
      </div>
    </article>
  );
}

function TocList({ headings }: { headings: Array<{ id: string; text: string; level: number }> }) {
  return (
    <ol className="mt-2 space-y-1.5 text-sm">
      {headings.map((heading) => (
        <li key={heading.id} className={heading.level === 3 ? "pl-3" : undefined}>
          <a href={`#${heading.id}`} className="text-muted-foreground hover:text-foreground hover:underline">
            {heading.text}
          </a>
        </li>
      ))}
    </ol>
  );
}
