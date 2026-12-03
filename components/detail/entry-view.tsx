import { Check, ExternalLink, Globe, History, Mail, MapPin, MapPinOff, Navigation, Pencil, Phone, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CMAS_LEVELS, depthExceedsLevel } from "@/lib/cmas";
import type { EntryDetail, EntrySummary, Fact, Tag } from "@/lib/content/types";
import type { Block } from "@/lib/wikitext/types";
import { tabForKind, OVERVIEW_TABS } from "@/lib/filters";
import { formatAccess, formatDate, formatDepth, formatNumber } from "@/lib/format";
import { MAX_WALK_DISTANCE, directionsUrl, formatCoordinate, formatDegreesMinutes, formatDuration, norgeskartUrl, walkMinutes } from "@/lib/geo";
import { DIVE_FIELDS, HANDLED_FIELDS, LOSS_FIELDS, VESSEL_FIELDS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { Callout, KindBadge, LevelRange, TagBadge } from "@/components/ui";
import { ConditionsPanel } from "@/components/conditions/conditions-panel";
import { InlineContent, WikiContent } from "@/components/wiki-content";
import { Breadcrumbs, FactTable, HeroImage, SectionHeading } from "@/components/detail/parts";
import { TravelFromMe } from "@/components/detail/travel-from-me";
import { SiteMap } from "@/components/map/site-map";
import type { MapPoint } from "@/components/map/gl";

/** Drop the hero image from the body so it is not shown twice. */
function withoutImage(blocks: Block[], src: string | undefined): Block[] {
  if (!src) return blocks;
  return blocks.flatMap((block): Block[] => {
    if (block.type === "image") return block.image.src === src ? [] : [block];
    if (block.type !== "gallery") return [block];
    const images = block.images.filter((image) => image.src !== src);
    if (images.length === 0) return [];
    if (images.length === 1) return [{ type: "image", image: images[0], float: "none", framed: false }];
    return [{ ...block, images }];
  });
}

const WARNING_TAGS: Tag[] = ["diving_banned", "not_diveable", "not_found", "closed"];
/** Shown in the Gassfylling list when the page has one, so not repeated as chips. */
const GAS_TAGS: Tag[] = ["gas", "nitrox", "trimix_gas"];

/** Infobox fields the key facts or the map column already show. */
const SHOWN_ELSEWHERE = new Set(["dykkedybde", "tilgjengelighet", "parkering", "liv", "gps"]);

type Props = {
  page: EntryDetail;
  summary: EntrySummary | null;
  /** Other places near this one, for the map. */
  nearby?: MapPoint[];
  /** Rendering an unsaved edit: no live data, no map, no edit links. */
  preview?: boolean;
};

export function EntryView({ page, summary, nearby = [], preview = false }: Props) {
  const kind = page.kind === "article" ? "dive_site" : page.kind;
  const isDive = kind === "dive_site" || kind === "wreck";
  const tab = tabForKind(kind);
  const tabLabel = OVERVIEW_TABS.find((item) => item.id === tab)?.label ?? "Oversikt";
  const region = summary?.region;
  const place = [region?.municipality, region?.county].filter(Boolean).join(", ");
  const hasPosition = page.lat !== null && page.lon !== null;
  const freshwater = page.tags.includes("freshwater") || page.tags.includes("altitude");
  const infoTags = page.tags.filter((tag) => !WARNING_TAGS.includes(tag) && !(page.gas && GAS_TAGS.includes(tag)));
  const blocks = withoutImage(page.blocks, page.image?.src);
  const editHref = `/wiki/${encodeURIComponent(page.slug)}/rediger`;

  return (
    <article className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      {preview ? null : (
        <Breadcrumbs
          items={[
            { href: "/oversikt", label: "Oversikt" },
            { href: `/oversikt?vis=${tab}`, label: tabLabel },
            ...(region?.county ? [{ href: `/oversikt?vis=${tab}&fylke=${encodeURIComponent(region.county)}`, label: region.county }] : []),
          ]}
        />
      )}

      <header className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-3xl">
          <h1 className="text-balance font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">{page.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <KindBadge kind={page.kind} />
            {place ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" aria-hidden />
                {place}
              </span>
            ) : null}
          </p>
        </div>
        {preview ? null : (
          <Link href={editHref} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-ink no-underline hover:bg-muted">
            <Pencil className="size-4" aria-hidden />
            Rediger
          </Link>
        )}
      </header>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-x-12">
        <div className="min-w-0 space-y-8 lg:col-start-1">
          <Warnings page={page} />
          {isDive ? <DiveFacts page={page} summary={preview ? null : summary} /> : <GasAndHours page={page} />}
          {infoTags.length > 0 ? (
            <ul className="-mt-4 flex flex-wrap gap-1.5" aria-label="Kjennetegn">
              {infoTags.map((tag) => (
                <li key={tag}>
                  <TagBadge tag={tag} />
                </li>
              ))}
            </ul>
          ) : null}
          <FactSections page={page} />
        </div>

        <aside className="space-y-6 lg:col-start-2 lg:row-span-2 lg:row-start-1" aria-label="Kart og kontakt">
          {hasPosition ? (
            <PositionBlock page={page} summary={summary} nearby={nearby} preview={preview} />
          ) : preview ? null : (
            <div className="grid aspect-[4/3] place-items-center rounded-xl border border-dashed border-border px-6 text-center text-sm text-muted-foreground">
              <p>
                <MapPinOff className="mx-auto mb-2 size-5" aria-hidden />
                Ingen posisjon.{" "}
                <Link href={editHref} className="font-semibold text-link underline underline-offset-2">
                  Legg den til
                </Link>
              </p>
            </div>
          )}
          {page.image ? <HeroImage image={page.image} caption={page.imageCaption} sizes="(min-width: 1024px) 340px, 100vw" preload={!hasPosition} /> : null}
          {page.contact ? <ContactBlock page={page} /> : null}
        </aside>

        <div className="min-w-0 space-y-12 lg:col-start-1">
          {isDive && hasPosition && !preview ? (
            <section aria-labelledby="forhold">
              <SectionHeading id="forhold" className="mb-5">
                Forhold nå
              </SectionHeading>
              <ConditionsPanel slug={page.slug} coastal={!freshwater} />
            </section>
          ) : null}

          {blocks.length > 0 ? (
            <section aria-label="Beskrivelse">
              {blocks[0]?.type !== "heading" ? <SectionHeading className="mb-4">Beskrivelse</SectionHeading> : null}
              <WikiContent blocks={blocks} className="[&>h2:first-child]:mt-0" />
            </section>
          ) : null}

          {preview ? null : <PageFooter page={page} editHref={editHref} />}
        </div>
      </div>
    </article>
  );
}

/* Key facts ------------------------------------------------------------------- */

function Fact({ label, children, detail, muted, className }: { label: ReactNode; children: ReactNode; detail?: ReactNode; muted?: boolean; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 text-base font-semibold leading-6", muted ? "font-medium text-muted-foreground" : "text-ink")}>{children}</dd>
      {detail ? <dd className="mt-0.5 text-xs leading-5 text-muted-foreground [&_a]:text-link [&_a]:underline">{detail}</dd> : null}
    </div>
  );
}

/** How a depth value is meant: a range is shallowest to deepest; one number is not specified further. */
function depthDetail(depth: EntryDetail["depth"]): string | undefined {
  if (!depth) return undefined;
  if (depth.min !== null && depth.max !== null && depth.min !== depth.max) return depth.open ? "Grunnest – dypest, og dypere" : "Grunnest – dypest";
  if (depth.max !== null) return depth.open ? "Og dypere" : "Én dybde oppgitt, ikke om det er grunnest eller dypest";
  return `«${depth.raw}»`;
}

function DiveFacts({ page, summary }: { page: EntryDetail; summary: EntrySummary | null }) {
  const level = page.level;
  const minLevel = level?.min ? CMAS_LEVELS[level.min] : null;
  const depth = formatDepth(page.depth);
  const access = formatAccess(page.access);
  const travel = summary?.travel ?? null;
  const walk = walkMinutes(travel?.roadDistance, Boolean(page.access?.shore));

  let walkValue: string | null = null;
  let walkDetail: string | undefined;
  if (page.access && !page.access.shore) {
    walkValue = "Båtdykk";
  } else if (walk !== null) {
    walkValue = walk <= 1 ? "Rett ved veien" : `ca. ${walk} min`;
    walkDetail = "Beregnet fra avstand til nærmeste bilvei";
  } else if (travel && travel.roadDistance > MAX_WALK_DISTANCE) {
    walkValue = "Langt fra vei";
    walkDetail = `Over ${formatNumber(MAX_WALK_DISTANCE / 1000)} km i luftlinje til nærmeste bilvei`;
  }

  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-y border-border py-5 sm:grid-cols-3">
      <Fact
        label="Nivå"
        muted={!minLevel}
        detail={
          minLevel ? (
            <>
              {[minLevel.name, minLevel.cmas].filter(Boolean).join(" · ")}. <Link href="/om#nivaer">Om nivåene</Link>
            </>
          ) : undefined
        }
      >
        {level && level.levels.length > 0 ? <LevelRange levels={level.levels} /> : (level?.raw ?? "Ikke oppgitt")}
      </Fact>
      <Fact label="Dybde" muted={!depth} detail={depth ? depthDetail(page.depth) : undefined}>
        {depth ?? (page.depth?.raw ? `«${page.depth.raw}»` : "Ikke oppgitt")}
      </Fact>
      <Fact label="Adkomst" muted={!access}>
        {access ?? (page.access?.raw || "Ikke oppgitt")}
      </Fact>
      <Fact label="Kjøretid" muted={!travel} detail={travel ? `Fra ${travel.city} sentrum, ${formatNumber(travel.driveKm, 0)} km` : undefined}>
        {travel ? formatDuration(travel.driveMinutes) : "Ukjent"}
      </Fact>
      <Fact label="Gange" muted={!walkValue} detail={walkDetail}>
        {walkValue ?? "Ukjent"}
      </Fact>
      <Fact label="Parkering" muted={!page.parking}>
        {page.parking ? <InlineContent nodes={page.parking} /> : "Ikke oppgitt"}
      </Fact>
    </dl>
  );
}

function Warnings({ page }: { page: EntryDetail }) {
  const minDepth = page.depth?.min ?? null;
  const level = page.level?.min ?? null;
  const exceeded = depthExceedsLevel(minDepth, level);
  const items: ReactNode[] = [];

  if (page.tags.includes("diving_banned")) items.push(<Callout key="ban" tone="danger" title="Dykkeforbud" />);
  if (page.tags.includes("not_diveable")) items.push(<Callout key="nodive" tone="warn" title="Ikke dykkbart" />);
  if (page.tags.includes("not_found")) items.push(<Callout key="notfound" tone="warn" title={page.kind === "wreck" ? "Vraket er ikke funnet" : "Ikke funnet"} />);
  if (page.tags.includes("closed")) items.push(<Callout key="closed" tone="warn" title="Nedlagt" />);
  if (exceeded !== null && level) {
    items.push(
      <Callout key="depth" tone="warn" title={`Dypere enn ${CMAS_LEVELS[level].name}`}>
        Grunneste del er {formatNumber(minDepth ?? 0)} m. {CMAS_LEVELS[level].name} er sertifisert ned til {exceeded} m.
      </Callout>
    );
  }
  if (page.notes && page.notes.length > 0) {
    items.push(
      <Callout key="notes" tone="warn" title="Merknader">
        <InlineContent nodes={page.notes} />
      </Callout>
    );
  }
  return items.length > 0 ? <div className="space-y-3">{items}</div> : null;
}

function FactSections({ page }: { page: EntryDetail }) {
  const byKey = new Map(page.facts.map((fact) => [fact.key, fact]));
  const pick = (keys: readonly string[], skip: Set<string> = new Set()) => keys.filter((key) => byKey.has(key) && !skip.has(key)).map((key) => byKey.get(key)!);
  const isWreck = page.kind === "wreck";

  const vessel = isWreck ? pick(VESSEL_FIELDS) : [];
  const loss = isWreck ? pick(LOSS_FIELDS) : [];
  // `dybde` is draught on wrecks (in "Skipet") and water depth elsewhere (in the key facts).
  const dive = pick(DIVE_FIELDS, new Set([...SHOWN_ELSEWHERE, "dybde"]));
  const used = new Set([...vessel, ...loss, ...dive].map((fact) => fact.key));
  const rest: Fact[] = page.facts.filter((fact) => !used.has(fact.key) && !HANDLED_FIELDS.has(fact.key) && !SHOWN_ELSEWHERE.has(fact.key) && fact.key !== "dybde");

  if (vessel.length + loss.length + dive.length + rest.length === 0 && page.life.length === 0) return null;

  return (
    <section aria-labelledby="fakta">
      <SectionHeading id="fakta" className="mb-4">
        Fakta
      </SectionHeading>
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        <FactTable title="Skipet" rows={vessel} />
        <FactTable title="Forliset" rows={loss} />
        <FactTable title={isWreck ? "Dykket" : "Stedet"} rows={dive} />
        <FactTable title="Annet" rows={rest} />
        {page.life.length > 0 ? (
          <section>
            <h3 className="text-sm font-semibold text-ink">Liv</h3>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {page.life.map((name) => (
                <li key={name} className="inline-flex h-7 items-center rounded-full bg-muted px-3 text-sm">
                  {name}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </section>
  );
}

/* Map column ---------------------------------------------------------------- */

function PositionBlock({ page, summary, nearby, preview }: { page: EntryDetail; summary: EntrySummary | null; nearby: MapPoint[]; preview: boolean }) {
  const lat = page.lat!;
  const lon = page.lon!;
  const gps = page.facts.find((fact) => fact.key === "gps");
  const isDive = page.kind === "dive_site" || page.kind === "wreck";
  const kind = page.kind === "article" ? "dive_site" : page.kind;
  return (
    <section aria-label="Posisjon">
      {preview ? (
        <div className="grid aspect-[4/3] place-items-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">Kartet vises etter lagring</div>
      ) : (
        <SiteMap point={{ slug: page.slug, title: page.title, kind, level: page.level?.min ?? null, lat, lon }} nearby={nearby} />
      )}
      <div className="mt-3 flex items-start justify-between gap-3">
        <p className="text-sm font-semibold leading-5 text-ink tabular">
          {formatDegreesMinutes(lat, "lat")}
          <br />
          {formatDegreesMinutes(lon, "lon")}
          <span className="mt-1 block text-xs font-normal text-muted-foreground">
            {formatCoordinate(lat, "lat")}, {formatCoordinate(lon, "lon")}
          </span>
        </p>
        <div className="flex shrink-0 gap-1.5">
          <a href={directionsUrl(lat, lon)} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-ink no-underline hover:bg-muted">
            <Navigation className="size-3.5" aria-hidden />
            Rute
          </a>
          <a href={norgeskartUrl(lat, lon)} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-ink no-underline hover:bg-muted">
            Norgeskart
            <ExternalLink className="size-3" aria-hidden />
          </a>
        </div>
      </div>
      {gps ? (
        <p className="mt-2 text-xs text-muted-foreground">
          GPS: <InlineContent nodes={gps.value} />
        </p>
      ) : null}
      {isDive && !preview ? (
        <div className="mt-3 border-t border-border pt-3">
          <TravelFromMe slug={page.slug} shore={Boolean(page.access?.shore)} />
        </div>
      ) : null}
      {preview || !summary?.travel || isDive ? null : (
        <p className="mt-3 text-sm text-muted-foreground">
          <strong className="font-semibold text-ink">{formatDuration(summary.travel.driveMinutes)}</strong> med bil fra {summary.travel.city} sentrum
        </p>
      )}
    </section>
  );
}

/** "Facebook" only when the link really goes there; anything else shows its host, so the label never misleads. */
function linkLabel(href: string) {
  const host = new URL(href).hostname.toLowerCase();
  return host === "facebook.com" || host.endsWith(".facebook.com") || host === "fb.com" ? "Facebook" : host.replace(/^www\./, "");
}

function ContactBlock({ page }: { page: EntryDetail }) {
  const contact = page.contact!;
  const rows = [
    contact.website ? { icon: Globe, href: contact.website, label: contact.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), external: true } : null,
    contact.facebook ? { icon: Globe, href: contact.facebook, label: linkLabel(contact.facebook), external: true } : null,
    contact.phone ? { icon: Phone, href: `tel:${contact.phone.replace(/[^\d+]/g, "")}`, label: contact.phone, external: false } : null,
    contact.email ? { icon: Mail, href: `mailto:${contact.email}`, label: contact.email, external: false } : null,
  ].filter((row) => row !== null);
  if (rows.length === 0 && !contact.visitAddress && !contact.postAddress && !contact.orgNumber) return null;
  return (
    <section aria-labelledby="kontakt" className="border-t border-border pt-4">
      <h2 id="kontakt" className="text-sm font-semibold text-ink">
        Kontakt
      </h2>
      <ul className="mt-2 space-y-2 text-sm">
        {rows.map((row) => (
          <li key={row.href} className="flex items-center gap-2">
            <row.icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <a href={row.href} className="truncate text-link underline" {...(row.external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>
              {row.label}
            </a>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-2 text-sm">
        {contact.visitAddress ? (
          <div>
            <dt className="text-xs text-muted-foreground">Besøksadresse</dt>
            <dd>{contact.visitAddress}</dd>
          </div>
        ) : null}
        {contact.postAddress && contact.postAddress !== contact.visitAddress ? (
          <div>
            <dt className="text-xs text-muted-foreground">Postadresse</dt>
            <dd>{contact.postAddress}</dd>
          </div>
        ) : null}
        {contact.orgNumber ? (
          <div>
            <dt className="text-xs text-muted-foreground">Org.nr.</dt>
            <dd className="tabular">{contact.orgNumber}</dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}

function GasAndHours({ page }: { page: EntryDetail }) {
  const gas = page.gas;
  const gases = gas
    ? [
        { label: "Luft", value: gas.air },
        { label: "Nitrox", value: gas.nitrox },
        { label: "Trimix", value: gas.trimix },
        { label: "Argon", value: gas.argon },
        { label: "Kontinuerlig blanding", value: gas.continuous },
      ]
    : [];
  const anyGas = gases.some((item) => item.value);
  if (!anyGas && page.openingHours.length === 0) return null;
  return (
    <div className="grid gap-x-10 gap-y-6 border-y border-border py-5 sm:grid-cols-2">
      {anyGas ? (
        <section>
          <h2 className="text-sm font-semibold text-ink">Gassfylling</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {gases.map((item) => (
              <li key={item.label} className={item.value ? "flex items-center gap-2 font-semibold text-ink" : "flex items-center gap-2 text-muted-foreground"}>
                {item.value ? <Check className="size-4 text-level-1" aria-hidden /> : <X className="size-4" aria-hidden />}
                <span>
                  {item.label}
                  <span className="sr-only">{item.value ? ": ja" : ": nei"}</span>
                </span>
              </li>
            ))}
          </ul>
          {gas?.notes ? <p className="mt-3 text-sm text-muted-foreground">{gas.notes}</p> : null}
        </section>
      ) : null}
      {page.openingHours.length > 0 ? (
        <section>
          <h2 className="text-sm font-semibold text-ink">Åpningstider</h2>
          <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
            {page.openingHours.map((row) => (
              <div key={row.label} className="contents">
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="text-foreground tabular">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
    </div>
  );
}

/* Page footer ------------------------------------------------------------------ */

export function PageFooter({ page, editHref }: { page: EntryDetail; editHref: string }) {
  const updated = formatDate(page.updatedAt);
  const categories = page.categories.filter((category) => !/^nivå/i.test(category));
  return (
    <footer className="space-y-4 border-t border-border pt-5 text-sm text-muted-foreground">
      <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {updated ? <span>Sist endret {updated}</span> : null}
        <Link href={editHref} className="inline-flex items-center gap-1.5 font-semibold text-link underline underline-offset-2">
          <Pencil className="size-3.5" aria-hidden />
          Rediger siden
        </Link>
        <Link href={`/wiki/${encodeURIComponent(page.slug)}/historikk`} className="inline-flex items-center gap-1.5 font-semibold text-link underline underline-offset-2">
          <History className="size-3.5" aria-hidden />
          Historikk
        </Link>
      </p>
      {categories.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Kategorier">
          {categories.map((category) => (
            <li key={category}>
              <Link href={`/oversikt?kategori=${encodeURIComponent(category)}`} className="inline-flex h-7 items-center rounded-full border border-border px-2.5 text-xs font-semibold text-foreground no-underline hover:bg-muted">
                {category}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </footer>
  );
}
