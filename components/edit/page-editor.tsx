"use client";

import type { Editor } from "@tiptap/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { EntryDetail, ImageInfo } from "@/lib/content/types";
import { type Draft, finishEditing, startEditing } from "@/lib/doc/edit-state";
import { type PageDoc, SECTION_OUTLINES } from "@/lib/doc/page-doc";
import { SITE_LICENCE } from "@/lib/licence";
import { cn } from "@/lib/utils";
import { wikiHref } from "@/lib/wiki-namespaces";
import { ArticleView } from "@/components/detail/article-view";
import { EntryView } from "@/components/detail/entry-view";
import { FactsForm } from "@/components/edit/facts-form";
import { type Registry, TextEditor } from "@/components/edit/text-editor";
import { type PageTitle, Toolbar } from "@/components/edit/toolbar";
import { WikiContent } from "@/components/wiki-content";

type Props = {
  /** The page being edited; null for a new page, which is created by the first save. */
  slug: string | null;
  doc: PageDoc;
  /** The version being edited; null when it is the imported one (or a new page). */
  parentId: number | null;
  canSave: boolean;
  /** Every page, for links. */
  titles: PageTitle[];
  /** For a new page: back to choosing its name and kind. */
  onBack?: () => void;
  /** Editing a discussion (`Diskusjon:<slug>`): text only, no facts. `title` is the page discussed. */
  talk?: { title: string };
};

const TALK_HINT = "Skriv nye innlegg nederst, med navnet ditt og datoen under.";

type Status = { kind: "idle" } | { kind: "busy"; action: "preview" | "save" } | { kind: "error"; message: string } | { kind: "stale"; message: string };

const SAVE_BLOCKERS: Record<string, string> = {
  lat: "breddegraden",
  lon: "lengdegraden",
  depthMin: "grunnest",
  depthMax: "dypest",
  built: "byggeåret",
  sunkYear: "forlisåret",
  lengthM: "lengden",
  beamM: "bredden",
  draughtM: "dypgåendet",
};

export function PageEditor({ slug, doc, parentId, canSave, titles, onBack, talk }: Props) {
  const router = useRouter();
  const ids = { comment: useId(), trap: useId() };
  const creating = slug === null;
  const pageHref = slug === null ? null : wikiHref(slug);
  const apiUrl = slug === null ? "/api/pages" : `/api/pages/${encodeURIComponent(slug)}`;
  const kind = doc.kind;
  const outline = SECTION_OUTLINES[kind];

  const [{ draft: startDraft, initial }] = useState(() => startEditing(doc));
  const [draft, setDraft] = useState<Draft>(startDraft);
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<{ id: string; editor: Editor } | null>(null);
  const [version, setVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [preview, setPreview] = useState<EntryDetail | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [comment, setComment] = useState("");
  const [trap, setTrap] = useState("");

  const editors = useRef(new Map<string, Editor>());
  const factCounter = useRef(0);

  const registry = useMemo<Registry>(
    () => ({
      register: (id, editor) => {
        if (editor) editors.current.set(id, editor);
        else editors.current.delete(id);
        setActive((current) => (current && current.id === id && !editor ? null : current));
      },
      focus: (id, editor) => setActive((current) => (current?.editor === editor ? current : { id, editor })),
      change: () => setVersion((value) => value + 1),
    }),
    []
  );

  const json = useCallback((key: string) => editors.current.get(key)?.getJSON() ?? initial.get(key), [initial]);
  const assemble = useCallback((from: Draft) => finishEditing(doc, from, json), [doc, json]);
  // What saving untouched would send; anything else is a change. A new page can always be saved.
  const baseline = useMemo(() => JSON.stringify(finishEditing(doc, startDraft, (key) => initial.get(key))), [doc, startDraft, initial]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDirty(creating || JSON.stringify(assemble(draft)) !== baseline), 200);
    return () => window.clearTimeout(timer);
  }, [assemble, baseline, creating, draft, version]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = useCallback((change: Partial<Draft>) => setDraft((current) => ({ ...current, ...change })), []);
  const onValidity = useCallback(
    (field: string, valid: boolean) =>
      setInvalid((current) => {
        if (valid === !current.has(field)) return current;
        const next = new Set(current);
        if (valid) next.delete(field);
        else next.add(field);
        return next;
      }),
    []
  );

  const problem = (() => {
    const bad = [...invalid].map((field) => SAVE_BLOCKERS[field] ?? field);
    if (bad.length) return `Rett ${bad.join(", ")}: det må være et tall.`;
    if ((draft.lat === null) !== (draft.lon === null)) return "Fyll inn både bredde- og lengdegrad, eller ingen av dem.";
    if (draft.depth && draft.depth.min !== null && draft.depth.max !== null && draft.depth.min > draft.depth.max) return "Grunnest kan ikke være dypere enn dypest.";
    return null;
  })();

  const post = async (body: Record<string, unknown>) => {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...body, ...(creating ? { kind: doc.kind, title: doc.title } : {}), website: trap }),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string; detail?: EntryDetail; id?: number; slug?: string };
    return { response, data };
  };

  const showPreview = async () => {
    setTab("preview");
    setStatus({ kind: "busy", action: "preview" });
    try {
      const { response, data } = await post({ preview: true, doc: assemble(draft) });
      if (!response.ok || !data.detail) throw new Error(data.error ?? "Kunne ikke vise forhåndsvisning.");
      setPreview(data.detail);
      setStatus({ kind: "idle" });
    } catch (error) {
      setStatus({ kind: "error", message: error instanceof Error ? error.message : "Kunne ikke vise forhåndsvisning." });
    }
  };

  const save = async () => {
    if (problem) return setStatus({ kind: "error", message: problem });
    setStatus({ kind: "busy", action: "save" });
    try {
      const { response, data } = await post({ doc: assemble(draft), comment, parent: parentId });
      if (response.status === 409 && !creating) return setStatus({ kind: "stale", message: data.error ?? "Siden er endret etter at du begynte å redigere." });
      if (!response.ok) throw new Error(data.error ?? "Kunne ikke lagre.");
      setDirty(false);
      router.push(pageHref ?? `/wiki/${encodeURIComponent(data.slug ?? doc.title.replace(/\s+/g, "_"))}`);
      router.refresh();
    } catch (error) {
      setStatus({ kind: "error", message: error instanceof Error ? error.message : "Kunne ikke lagre." });
    }
  };

  const busy = status.kind === "busy";
  const image: ImageInfo | null = doc.fields.image;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-16 pt-6 sm:px-6">
      <nav aria-label="Brødsmulesti" className="text-sm text-muted-foreground">
        {pageHref ? (
          <Link href={pageHref} className="hover:text-foreground hover:underline">
            ← {talk ? `Diskusjon: ${talk.title}` : doc.title}
          </Link>
        ) : (
          <button type="button" onClick={onBack} className="hover:text-foreground hover:underline">
            ← Endre navn, type eller posisjon
          </button>
        )}
      </nav>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">{creating ? `Ny side: ${doc.title}` : talk ? `Rediger diskusjon: ${talk.title}` : `Rediger ${doc.title}`}</h1>
        {pageHref ? (
          <Link href={`${pageHref}/historikk`} className="text-sm font-semibold text-link underline underline-offset-2">
            Historikk
          </Link>
        ) : null}
      </div>
      {creating ? (
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Fyll inn det du vet; andre kan fylle på senere. Siden lages når du lagrer.
        </p>
      ) : null}

      <div className="mt-6 flex gap-1 border-b border-border" role="tablist" aria-label="Visning">
        {(
          [
            ["edit", "Rediger"],
            ["preview", "Forhåndsvisning"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => (id === "preview" ? showPreview() : setTab("edit"))}
            className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-semibold", tab === id ? "border-ink text-ink" : "border-transparent text-muted-foreground hover:text-ink")}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Hidden, not removed, during preview: the text boxes keep their content and undo history. */}
      <div className={cn("mt-6", tab !== "edit" && "hidden")}>
        {talk ? null : (
          <section aria-labelledby="fakta" className="mb-12">
            <h2 id="fakta" className="font-display text-xl font-bold text-ink">
              Fakta
            </h2>
            <div className="mt-3">
              <FactsForm
                kind={kind}
                draft={draft}
                update={update}
                image={image}
                initial={initial}
                registry={registry}
                onValidity={onValidity}
                newFactId={() => `n${(factCounter.current += 1)}`}
              />
            </div>
          </section>
        )}

        <div>
          <Toolbar editor={active?.editor ?? null} kind={kind} line={Boolean(active && !active.id.startsWith("section:"))} titles={titles} />
          <p className="mt-2 text-xs text-muted-foreground">{talk ? TALK_HINT : "Overskriftene er faste. Tomme deler vises ikke på siden."}</p>
          <div className="mt-4 grid gap-6">
            {outline.map((section) => (
              <section key={section.key} aria-label={section.title || "Tekst"}>
                {section.title ? <h2 className="font-display text-xl font-bold text-ink">{section.title}</h2> : null}
                <div className="mt-2 rounded-xl border border-border bg-card focus-within:border-ring">
                  <TextEditor
                    id={`section:${section.key}`}
                    kind={kind}
                    variant="section"
                    content={initial.get(`section:${section.key}`)}
                    placeholder={talk ? "Skriv det første innlegget her." : section.hint}
                    label={talk ? "Diskusjon" : section.title || "Tekst"}
                    registry={registry}
                  />
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>

      {tab === "preview" ? (
        <div className="mt-4 rounded-xl border border-border bg-background">
          {status.kind === "busy" && status.action === "preview" ? (
            <p className="p-6 text-sm text-muted-foreground">Lager forhåndsvisning …</p>
          ) : preview ? (
            talk ? (
              <WikiContent blocks={preview.blocks} className="mx-auto max-w-3xl px-4 py-8 sm:px-6" />
            ) : preview.kind === "article" ? (
              <ArticleView page={preview} summary={null} preview />
            ) : (
              <EntryView page={preview} summary={null} preview />
            )
          ) : null}
        </div>
      ) : null}

      <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-4">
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
          <Link href={pageHref ?? "/"} className="inline-flex h-10 items-center rounded-lg px-3 text-sm font-semibold text-ink no-underline hover:bg-muted">
            Avbryt
          </Link>
          <button
            type="button"
            onClick={save}
            disabled={busy || !dirty || !canSave}
            className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {status.kind === "busy" && status.action === "save" ? "Lagrer …" : creating ? "Lag siden" : "Lagre"}
          </button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Når du lagrer, publiseres bidraget under{" "}
          <a href={SITE_LICENCE.url} target="_blank" rel="noopener noreferrer" className="underline">
            {SITE_LICENCE.short}
          </a>
          , som resten av Dykkepedia.
        </p>
        {!canSave ? <p className="mt-2 text-sm text-danger-ink">Lagring er ikke satt opp på denne serveren.</p> : null}
        {problem && dirty ? <p className="mt-2 text-sm text-danger-ink">{problem}</p> : null}
        {status.kind === "error" ? (
          <p role="alert" className="mt-2 text-sm text-danger-ink">
            {status.message}
          </p>
        ) : null}
        {status.kind === "stale" ? (
          <p role="alert" className="mt-2 text-sm text-danger-ink">
            {status.message} Åpne{" "}
            <a href={`${pageHref}/rediger`} target="_blank" rel="noopener" className="font-semibold underline">
              den nyeste versjonen i en ny fane
            </a>{" "}
            og legg inn endringen din der.
          </p>
        ) : null}
      </div>
    </div>
  );
}
