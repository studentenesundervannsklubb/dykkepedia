/**
 * The layout of an article, shared by the reading view
 * (components/detail/article-view.tsx) and the editor
 * (components/edit/page-editor.tsx). No state, nothing from the server.
 */
import type { ReactNode } from "react";
import type { ArticleSummary } from "@/lib/content/types";
import { cn } from "@/lib/utils";
import { PAGE_TITLE_CLASS, TitleBand, type HeroFit } from "@/components/detail/parts";

export function articleBreadcrumbs(summary: ArticleSummary | null): Array<{ href: string; label: string }> {
  const theme = summary?.theme;
  return [
    { href: "/oversikt", label: "Oversikt" },
    { href: "/oversikt?vis=kunnskap", label: "Kunnskap" },
    ...(theme ? [{ href: `/oversikt?vis=kunnskap#${encodeURIComponent(theme)}`, label: theme }] : []),
  ];
}

/**
 * The title band (with the article's picture, as on place pages), then the
 * text in a reading column, with the table of contents beside it on wide
 * screens when there is one.
 */
export function ArticleShell({
  title,
  summary,
  actions,
  hero,
  heroFit,
  toc,
  children,
  className,
}: {
  title: string;
  summary: ArticleSummary | null;
  actions?: ReactNode;
  /** The article's picture, at the top (components/detail/parts.tsx `PageHero`). */
  hero?: ReactNode;
  /** How the picture sits in the band (`heroFit`). */
  heroFit?: HeroFit | null;
  toc?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <article className={cn("w-full pb-16", className)}>
      <TitleBand breadcrumbs={articleBreadcrumbs(summary)} hero={hero} heroFit={heroFit}>
        <h1 className={PAGE_TITLE_CLASS}>{title}</h1>
        {actions ? <p className="mt-5 flex flex-wrap gap-2">{actions}</p> : null}
      </TitleBand>
      <div className={cn("mx-auto mt-8 w-full max-w-6xl px-4 sm:px-6", toc && "grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_240px]")}>
        <div className="min-w-0 max-w-3xl">{children}</div>
        {toc}
      </div>
    </article>
  );
}
