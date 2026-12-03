import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { RestoreButton } from "@/components/edit/restore-button";
import { resolveSlug } from "@/lib/content/load";
import { editingAvailable, importedSource, listRevisions, revisionText } from "@/lib/revisions";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ vis?: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolved = resolveSlug((await params).slug);
  return { title: resolved && "page" in resolved ? `Historikk for ${resolved.page.title}` : "Historikk", robots: { index: false } };
}

const when = new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Oslo" });
const day = new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium", timeZone: "Europe/Oslo" });
const size = (length: number) => `${length.toLocaleString("nb-NO")} tegn`;

export default async function HistoryPage({ params, searchParams }: Props) {
  const resolved = resolveSlug((await params).slug);
  if (!resolved) notFound();
  if ("redirect" in resolved) permanentRedirect(`/wiki/${encodeURIComponent(resolved.redirect)}/historikk`);
  const { slug, title } = resolved.page;
  const pageHref = `/wiki/${encodeURIComponent(slug)}`;

  const [revisions, imported] = await Promise.all([listRevisions(slug), importedSource(slug)]);
  const shown = (await searchParams).vis;
  const shownText = shown === "import" ? (imported?.raw ?? null) : shown ? await revisionText(slug, Number(shown)) : null;

  const rows = [
    ...revisions.map((revision, index) => ({
      key: String(revision.id),
      target: revision.id as number | "import",
      label: `Versjon ${revision.id}`,
      date: when.format(new Date(revision.createdAt)),
      comment: revision.comment,
      length: revision.length,
      current: index === 0,
    })),
    ...(imported
      ? [
          {
            key: "import",
            target: "import" as const,
            label: "Første versjon",
            date: imported.updated ? day.format(new Date(imported.updated)) : "",
            comment: null,
            length: imported.raw.length,
            current: revisions.length === 0,
          },
        ]
      : []),
  ];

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
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {row.comment ?? (row.target === "import" ? "Importert" : "Uten kommentar")} · <span className="tabular">{size(row.length)}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link href={`?vis=${row.key}`} scroll={false} className="text-xs font-semibold text-link underline underline-offset-2">
                  Vis tekst
                </Link>
                {row.current || !editingAvailable ? null : <RestoreButton slug={slug} target={row.target} label="Gjenopprett" />}
              </div>
            </li>
          ))}
        </ol>

        {shownText !== null ? (
          <section className="mt-8" aria-label="Tekst">
            <h2 className="text-sm font-semibold text-ink">{rows.find((row) => row.key === shown)?.label ?? "Versjon"}</h2>
            <pre className="mt-2 max-h-[70vh] overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-card p-4 font-mono text-[13px] leading-6">{shownText}</pre>
          </section>
        ) : null}
      </div>
    </main>
  );
}
