"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { LocateFixed } from "lucide-react";
import { useId, useMemo, useState } from "react";
import type { EntryKind, PageKind } from "@/lib/content/types";
import { NEEDS_POSITION, NEW_KINDS, cleanTitle, titleProblem } from "@/lib/doc/new-page";
import { type PageDoc, newDoc } from "@/lib/doc/page-doc";
import { haversineKm } from "@/lib/geo";
import { KIND_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { KindIcon } from "@/components/ui";
import { PageEditor } from "@/components/edit/page-editor";
import type { PageTitle } from "@/components/edit/toolbar";

const PositionMap = dynamic(() => import("@/components/edit/position-map"), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-lg bg-muted" />,
});

export type KnownPlace = {
  slug: string;
  title: string;
  kind: EntryKind;
  lat: number | null;
  lon: number | null;
};

const KIND_HINT: Record<PageKind, string> = {
  dive_site: "Et sted å dykke, fra land eller båt.",
  wreck: "Et skip, fly eller annet vrak under vann.",
  club: "En dykkeklubb.",
  shop: "En dykkebutikk, et dykkesenter eller en fyllestasjon.",
  article: "En artikkel om dykking: teknikk, utstyr, sikkerhet.",
};

const EXAMPLE_NAME: Record<PageKind, string> = {
  dive_site: "Gravdalsneset",
  wreck: "D/S Hansa",
  club: "Bergen dykkeklubb",
  shop: "Gulen dykkesenter",
  article: "Dykking i kaldt vann",
};

const key = (value: string) => value.replaceAll("_", " ").replace(/\s+/g, " ").trim().toLocaleLowerCase("nb-NO");

/** Choose the kind, name and position, see what already exists nearby, then fill in the page. */
export function NewPage({ places, titles, canSave }: { places: KnownPlace[]; titles: PageTitle[]; canSave: boolean }) {
  const ids = { name: useId() };
  const [kind, setKind] = useState<PageKind>("dive_site");
  const [title, setTitle] = useState("");
  const [position, setPosition] = useState<{ lat: number; lon: number } | null>(null);
  const [doc, setDoc] = useState<PageDoc | null>(null);
  const [tried, setTried] = useState(false);
  const [locating, setLocating] = useState<string | null>(null);

  const place = kind !== "article";
  const name = cleanTitle(title);
  const taken = name ? titles.find((page) => key(page.title) === key(name)) : undefined;
  const problem = titleProblem(title) ?? (taken ? "taken" : null) ?? (NEEDS_POSITION.has(kind) && !position ? "Klikk i kartet der stedet er." : null);

  const similar = useMemo(() => {
    const wanted = key(name);
    if (wanted.length < 4) return [];
    return titles.filter((page) => key(page.title) !== wanted && (key(page.title).includes(wanted) || wanted.includes(key(page.title)))).slice(0, 5);
  }, [name, titles]);

  const nearby = useMemo(() => {
    if (!position || !place) return [];
    return places
      .flatMap((item) =>
        item.lat === null || item.lon === null
          ? []
          : [
              {
                item,
                km: haversineKm(position.lat, position.lon, item.lat, item.lon),
              },
            ],
      )
      .filter(({ km }) => km <= 0.5)
      .sort((a, b) => a.km - b.km)
      .slice(0, 5);
  }, [place, places, position]);

  if (doc)
    return (
      <PageEditor
        key={`${doc.kind}:${doc.title}`}
        slug={null}
        doc={doc}
        parentId={null}
        canSave={canSave}
        titles={titles}
        onBack={() => {
          setDoc(null);
          window.scrollTo({ top: 0 });
        }}
      />
    );

  const locate = () => {
    if (!navigator.geolocation) return setLocating("Nettleseren kan ikke finne posisjonen.");
    setLocating("Finner posisjonen …");
    navigator.geolocation.getCurrentPosition(
      (found) => {
        setPosition({
          lat: Math.round(found.coords.latitude * 1e5) / 1e5,
          lon: Math.round(found.coords.longitude * 1e5) / 1e5,
        });
        setLocating(null);
      },
      () => setLocating("Fikk ikke tak i posisjonen. Klikk i kartet i stedet."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const start = () => {
    setTried(true);
    if (problem) return;
    const next = newDoc(kind, name);
    if (place && position) next.fields = { ...next.fields, lat: position.lat, lon: position.lon };
    setDoc(next);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 sm:px-6">
      <h1 className="font-display text-3xl font-bold tracking-tight text-ink">Legg til en side</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">Kjenner du et dykkested, et vrak, en klubb eller en butikk som mangler? Begynn med navnet og hvor det er.</p>

      <fieldset className="mt-8">
        <legend className="text-sm font-semibold text-ink">Hva vil du legge til?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {NEW_KINDS.map((option) => (
            <label
              key={option}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-3 transition-colors",
                kind === option ? "border-ink ring-1 ring-ink" : "border-border hover:border-foreground/30",
              )}
            >
              <input type="radio" name="kind" value={option} checked={kind === option} onChange={() => setKind(option)} className="sr-only" />
              <KindIcon kind={option} className="mt-0.5 size-5 shrink-0" />
              <span>
                <span className="block text-sm font-semibold text-ink">{KIND_LABEL[option]}</span>
                <span className="block text-xs text-muted-foreground">{KIND_HINT[option]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-6">
        <label htmlFor={ids.name} className="text-sm font-semibold text-ink">
          Navn
        </label>
        <input
          id={ids.name}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={EXAMPLE_NAME[kind]}
          aria-invalid={tried && Boolean(titleProblem(title) || taken)}
          className="mt-1 h-11 w-full rounded-lg border border-border bg-card px-3 text-[15px] focus:border-ring focus:outline-none aria-[invalid=true]:border-danger"
        />
        {taken ? (
          <p className="mt-1 text-sm text-danger-ink">
            Det finnes allerede en side som heter{" "}
            <Link href={`/wiki/${encodeURIComponent(taken.slug)}`} className="font-semibold underline">
              {taken.title}
            </Link>
            . Rett den, eller velg et annet navn.
          </p>
        ) : tried && titleProblem(title) ? (
          <p className="mt-1 text-sm text-danger-ink">{titleProblem(title)}</p>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">Navnet blir adressen til siden og kan ikke endres etterpå.</p>
        )}
        {similar.length > 0 && !taken ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Lignende navn:{" "}
            {similar.map((page, index) => (
              <span key={page.slug}>
                {index > 0 ? ", " : null}
                <Link href={`/wiki/${encodeURIComponent(page.slug)}`} className="text-link underline">
                  {page.title}
                </Link>
              </span>
            ))}
          </p>
        ) : null}
      </div>

      {place ? (
        <div className="mt-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink">Posisjon</p>
              <p className="text-xs text-muted-foreground">
                {kind === "club" || kind === "shop" ? "Der klubben eller butikken holder til." : "Der man går i vannet, eller der vraket ligger."} Klikk i kartet; zoom inn for å
                treffe nøyaktig.
              </p>
            </div>
            <button
              type="button"
              onClick={locate}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold hover:bg-muted"
            >
              <LocateFixed className="size-4" aria-hidden />
              Bruk min posisjon
            </button>
          </div>
          <div className="mt-2">
            <PositionMap lat={position?.lat ?? null} lon={position?.lon ?? null} onChange={(lat, lon) => setPosition({ lat, lon })} />
          </div>
          <p className={cn("mt-1 text-xs tabular", tried && NEEDS_POSITION.has(kind) && !position ? "text-danger-ink" : "text-muted-foreground")}>
            {locating ??
              (position
                ? `${position.lat.toFixed(5)} N, ${position.lon.toFixed(5)} Ø`
                : NEEDS_POSITION.has(kind)
                  ? "Ingen posisjon valgt ennå."
                  : "Ingen posisjon valgt (valgfritt).")}
          </p>
          {nearby.length > 0 ? (
            <div className="mt-3 rounded-xl border border-warn/40 bg-warn-soft p-3 text-sm">
              <p className="font-semibold text-warn-ink">Finnes det allerede? Disse er under 500 m unna:</p>
              <ul className="mt-1.5 space-y-1">
                {nearby.map(({ item, km }) => (
                  <li key={item.slug} className="flex items-center gap-2">
                    <KindIcon kind={item.kind} className="size-4 shrink-0" />
                    <Link href={`/wiki/${encodeURIComponent(item.slug)}`} className="font-semibold text-link underline">
                      {item.title}
                    </Link>
                    <span className="text-muted-foreground tabular">{Math.round(km * 1000)} m</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-xs text-warn-ink">Er det samme sted, rett heller den siden.</p>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={start}
          className="inline-flex h-11 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Fortsett
        </button>
        {tried && problem && problem !== "taken" && problem !== titleProblem(title) ? <p className="text-sm text-danger-ink">{problem}</p> : null}
      </div>
    </div>
  );
}
