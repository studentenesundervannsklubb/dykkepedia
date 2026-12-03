import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArticleView } from "@/components/detail/article-view";
import { EntryView } from "@/components/detail/entry-view";
import { RestoreButton } from "@/components/edit/restore-button";
import { getImportedDoc } from "@/lib/content/load";
import { getLivePage } from "@/lib/content/live";
import { buildFromDoc } from "@/lib/doc/page-doc";
import { editingAvailable, listRevisions, revisionDoc } from "@/lib/revisions";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ vis?: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const live = await getLivePage((await params).slug);
  return { title: live && "page" in live ? `Historikk for ${live.page.title}` : "Historikk", robots: { index: false } };
}

const when = new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Oslo" });
const day = new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium", timeZone: "Europe/Oslo" });

export default async function HistoryPage({ params, searchParams }: Props) {
  const live = await getLivePage((await params).slug);
  if (!live) notFound();
  if ("redirect" in live) permanentRedirect(`/wiki/${encodeURIComponent(live.redirect)}/historikk`);
  const { slug, title } = live.page;
  const pageHref = `/wiki/${encodeURIComponent(slug)}`;

  const revisions = await listRevisions(slug);
  const imported = live.imported ? getImportedDoc(slug) : null;
  const shown = (await searchParams).vis;

  const rows = [
    ...revisions.map((revision, index) => ({
      key: String(revision.id),
      target: revision.id as number | "import",
      label: index === revisions.length - 1 && !imported ? "Første versjon" : `Versjon ${revision.id}`,
      date: when.format(new Date(revision.createdAt)),
      comment: revision.comment ?? (index === revisions.length - 1 && !imported ? "Siden ble opprettet" : null),
      current: index === 0,
    })),
    ...(imported
      ? [
          {
            key: "import",
            target: "import" as const,
            label: "Første versjon",
            date: imported.updatedAt ? day.format(new Date(imported.updatedAt)) : "",
            comment: "Fra den gamle Dykkepedia",
            current: revisions.length === 0,
          },
        ]
      : []),
  ];

  const shownDoc = shown === "import" ? (imported?.doc ?? null) : shown && /^\d+$/.test(shown) ? await revisionDoc(slug, Number(shown)) : null;
  const shownPage = shownDoc ? buildFromDoc(slug, shownDoc, null).detail : null;

  return (
    <main id="innhold" className="flex-1">
      <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 sm:px-6">
        <nav aria-label="Brødsmulesti" className="text-sm text-muted-foreground">
          <Link href={pageHref} className="hover:text-foreground hover:underline">
            ← {title}
          </Link>
        </nav>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink">Historikk for {title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Nyeste først. <strong className="font-semibold text-ink">Gjenopprett</strong> lager en ny versjon, så ingenting slettes.
        </p>

        <ol className="mt-6 divide-y divide-border border-y border-border">
          {rows.map((row) => (
            <li key={row.key} className={cn("flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3", shown === row.key && "bg-muted/60")}>
              <div className="min-w-0">
                <p className="text-sm">
                  <span className="font-semibold text-ink">{row.label}</span>
                  {row.current ? <span className="ml-2 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white">Nå</span> : null}
                  <span className="ml-2 text-muted-foreground tabular">{row.date}</span>
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">{row.comment ?? "Uten kommentar"}</p>
              </div>
              <div className="flex items-center gap-2">
                <Link href={`?vis=${row.key}`} scroll={false} className="text-xs font-semibold text-link underline underline-offset-2">
                  Vis
                </Link>
                {row.current || !editingAvailable ? null : <RestoreButton slug={slug} target={row.target} label="Gjenopprett" />}
              </div>
            </li>
          ))}
        </ol>
      </div>

      {shownPage ? (
        <section className="mt-2 border-t border-border bg-muted/30 pt-4" aria-label={rows.find((row) => row.key === shown)?.label ?? "Versjon"}>
          <p className="mx-auto max-w-3xl px-4 text-sm font-semibold text-ink sm:px-6">
            {rows.find((row) => row.key === shown)?.label ?? "Versjon"}, slik den så ut
          </p>
          {shownPage.kind === "article" ? <ArticleView page={shownPage} summary={null} preview /> : <EntryView page={shownPage} summary={null} preview />}
        </section>
      ) : null}
    </main>
  );
}
