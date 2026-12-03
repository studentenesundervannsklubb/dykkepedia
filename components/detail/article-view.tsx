import { ExternalLink } from "lucide-react";
import type { ArticleSummary, EntryDetail } from "@/lib/content/types";
import { formatDate } from "@/lib/format";
import { WikiContent } from "@/components/wiki-content";
import { Breadcrumbs, HeroImage } from "@/components/detail/parts";

export function ArticleView({ page, summary }: { page: EntryDetail; summary: ArticleSummary | null }) {
  const headings = page.blocks.flatMap((block) => (block.type === "heading" && block.level <= 3 ? [{ id: block.id, text: block.text, level: block.level }] : []));
  const updated = formatDate(page.updatedAt);
  const theme = summary?.theme;
  const showToc = headings.length >= 3;

  return (
    <article className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      <Breadcrumbs
        items={[
          { href: "/oversikt", label: "Oversikt" },
          { href: "/oversikt?vis=kunnskap", label: "Kunnskap" },
          ...(theme ? [{ href: `/oversikt?vis=kunnskap#${encodeURIComponent(theme)}`, label: theme }] : []),
        ]}
      />
      <div className={showToc ? "mt-4 grid gap-10 lg:grid-cols-[minmax(0,1fr)_240px]" : "mt-4"}>
        <div className="min-w-0 max-w-3xl">
          <header>
            <h1 className="text-balance font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">{page.title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Fra Dykkepedia-arkivet{updated ? <>, sist endret {updated}</> : null} ·{" "}
              <a href={`https://dykkepedia.com/wiki/${encodeURIComponent(page.slug)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
                Originalsiden
                <ExternalLink className="size-3" aria-hidden />
              </a>
            </p>
          </header>
          {showToc ? (
            <details className="mt-6 rounded-xl border border-border bg-card px-4 py-3 lg:hidden">
              <summary className="cursor-pointer text-sm font-semibold text-ink">Innhold</summary>
              <TocList headings={headings} />
            </details>
          ) : null}
          {page.image ? (
            <div className="mt-6">
              <HeroImage image={page.image} caption={page.imageCaption} />
            </div>
          ) : null}
          <WikiContent blocks={page.blocks} className="mt-8 [&>h2:first-child]:mt-0" />
        </div>
        {showToc ? (
          <nav aria-label="Innhold" className="hidden lg:block">
            <div className="sticky top-20">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Innhold</p>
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
