"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import type { EntryDetail } from "@/lib/content/types";
import { cn } from "@/lib/utils";
import { ArticleView } from "@/components/detail/article-view";
import { EntryView } from "@/components/detail/entry-view";

type Props = {
  slug: string;
  title: string;
  initialText: string;
  /** The version being edited; null when it is the first, imported one. */
  parentId: number | null;
  canSave: boolean;
};

type Status = { kind: "idle" } | { kind: "busy"; action: "preview" | "save" } | { kind: "error"; message: string } | { kind: "stale"; message: string };

const HELP: Array<[string, string]> = [
  ["== Overskrift ==", "Overskrift"],
  ["'''fet''' og ''kursiv''", "Fet og kursiv"],
  ["[[Gravdalsneset]]", "Lenke til en annen side"],
  ["[https://yr.no Yr]", "Lenke ut"],
  ["* punkt", "Punktliste"],
  ["[[Fil:Bilde.jpg|thumb|Tekst]]", "Bilde som allerede er lastet opp"],
  ["| dykkedybde = 5-30 m", "Dybde i faktaboksen: grunnest–dypest"],
  ["| posisjon = 60.39, 5.25", "Posisjon i faktaboksen"],
];

export function Editor({ slug, title, initialText, parentId, canSave }: Props) {
  const router = useRouter();
  const ids = { text: useId(), comment: useId(), trap: useId() };
  const [text, setText] = useState(initialText);
  const [comment, setComment] = useState("");
  const [trap, setTrap] = useState("");
  const [tab, setTab] = useState<"text" | "preview">("text");
  const [preview, setPreview] = useState<EntryDetail | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const dirty = text !== initialText;
  const pageHref = `/wiki/${encodeURIComponent(slug)}`;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const post = async (body: Record<string, unknown>) => {
    const response = await fetch(`/api/pages/${encodeURIComponent(slug)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...body, website: trap }),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string; detail?: EntryDetail; id?: number };
    return { response, data };
  };

  const showPreview = async () => {
    setTab("preview");
    setStatus({ kind: "busy", action: "preview" });
    try {
      const { response, data } = await post({ preview: true, text });
      if (!response.ok || !data.detail) throw new Error(data.error ?? "Kunne ikke vise forhåndsvisning.");
      setPreview(data.detail);
      setStatus({ kind: "idle" });
    } catch (error) {
      setStatus({ kind: "error", message: error instanceof Error ? error.message : "Kunne ikke vise forhåndsvisning." });
    }
  };

  const save = async () => {
    setStatus({ kind: "busy", action: "save" });
    try {
      const { response, data } = await post({ text, comment, parent: parentId });
      if (response.status === 409) {
        setStatus({ kind: "stale", message: data.error ?? "Siden er endret etter at du begynte." });
        return;
      }
      if (!response.ok) throw new Error(data.error ?? "Kunne ikke lagre.");
      window.onbeforeunload = null;
      router.push(pageHref);
      router.refresh();
    } catch (error) {
      setStatus({ kind: "error", message: error instanceof Error ? error.message : "Kunne ikke lagre." });
    }
  };

  const busy = status.kind === "busy";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      <nav aria-label="Brødsmulesti" className="text-sm text-muted-foreground">
        <Link href={pageHref} className="hover:text-foreground hover:underline">
          ← {title}
        </Link>
      </nav>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">Rediger {title}</h1>
        <Link href={`${pageHref}/historikk`} className="text-sm font-semibold text-link underline underline-offset-2">
          Historikk
        </Link>
      </div>

      <div className="mt-6 flex gap-1 border-b border-border" role="tablist" aria-label="Visning">
        {(
          [
            ["text", "Tekst"],
            ["preview", "Forhåndsvisning"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => (id === "preview" ? showPreview() : setTab("text"))}
            className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-semibold", tab === id ? "border-ink text-ink" : "border-transparent text-muted-foreground hover:text-ink")}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "text" ? (
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div>
            <label htmlFor={ids.text} className="sr-only">
              Sidens tekst
            </label>
            <textarea
              id={ids.text}
              value={text}
              onChange={(event) => setText(event.target.value)}
              spellCheck={false}
              className="block min-h-[65vh] w-full resize-y rounded-xl border border-border bg-card p-4 font-mono text-[13px] leading-6 text-foreground focus:border-ring focus:outline-none"
            />
          </div>
          <aside className="text-sm">
            <h2 className="font-semibold text-ink">Slik skriver du</h2>
            <dl className="mt-2 divide-y divide-border border-y border-border">
              {HELP.map(([code, meaning]) => (
                <div key={code} className="py-2">
                  <dt>
                    <code className="break-all rounded bg-muted px-1 py-0.5 font-mono text-xs text-ink">{code}</code>
                  </dt>
                  <dd className="mt-1 text-xs text-muted-foreground">{meaning}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-border bg-background">
          {status.kind === "busy" && status.action === "preview" ? (
            <p className="p-6 text-sm text-muted-foreground">Lager forhåndsvisning …</p>
          ) : preview ? (
            preview.kind === "article" ? (
              <ArticleView page={preview} summary={null} preview />
            ) : (
              <EntryView page={preview} summary={null} preview />
            )
          ) : null}
        </div>
      )}

      <div className="sticky bottom-0 -mx-4 mt-6 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-4">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor={ids.comment} className="sr-only">
            Hva endret du?
          </label>
          <input
            id={ids.comment}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={200}
            placeholder="Hva endret du? (valgfritt)"
            className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-sm placeholder:text-muted-foreground focus:border-ring focus:outline-none"
          />
          <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
            <label htmlFor={ids.trap}>Ikke fyll ut</label>
            <input id={ids.trap} tabIndex={-1} autoComplete="off" value={trap} onChange={(event) => setTrap(event.target.value)} />
          </div>
          <Link href={pageHref} className="inline-flex h-10 items-center rounded-lg px-3 text-sm font-semibold text-ink no-underline hover:bg-muted">
            Avbryt
          </Link>
          <button
            type="button"
            onClick={save}
            disabled={busy || !dirty || !canSave}
            className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {status.kind === "busy" && status.action === "save" ? "Lagrer …" : "Lagre"}
          </button>
        </div>
        {!canSave ? <p className="mt-2 text-sm text-danger-ink">Lagring er ikke satt opp på denne serveren.</p> : null}
        {status.kind === "error" ? (
          <p role="alert" className="mt-2 text-sm text-danger-ink">
            {status.message}
          </p>
        ) : null}
        {status.kind === "stale" ? (
          <p role="alert" className="mt-2 text-sm text-danger-ink">
            {status.message} Kopier teksten din, åpne{" "}
            <Link href={`${pageHref}/rediger`} className="font-semibold underline" onClick={() => router.refresh()}>
              den nyeste versjonen
            </Link>{" "}
            og legg inn endringen på nytt.
          </p>
        ) : null}
      </div>
    </div>
  );
}
