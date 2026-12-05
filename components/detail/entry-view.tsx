import { Check, Globe, History, Mail, Map as MapIcon, MapPin, MapPinOff, Navigation, Pencil, Phone, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CMAS_LEVELS, depthExceedsLevel } from "@/lib/cmas";
import type { EntryDetail, EntrySummary, Fact, Tag } from "@/lib/content/types";
import type { TimelinePicture } from "@/lib/checkins/timeline";
import type { Block } from "@/lib/doc/model";
import { tabForKind, OVERVIEW_TABS } from "@/lib/filters";
import { formatAccess, formatDate, formatDepth, formatNumber } from "@/lib/format";
import { MAX_WALK_DISTANCE, directionsUrl, formatCoordinate, formatDegreesMinutes, formatDuration, walkMinutes } from "@/lib/geo";
import { DIVE_FIELDS, HANDLED_FIELDS, LOSS_FIELDS, SHOWN_ELSEWHERE, VESSEL_FIELDS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { Callout, KindBadge, LevelRange, TagBadge } from "@/components/ui";
import { ConditionsSection } from "@/components/conditions/conditions-section";
import { InlineContent, WikiContent } from "@/components/wiki-content";
import { Breadcrumbs, FactTable, PageHero, SectionHeading, heroFit } from "@/components/detail/parts";
import { TalkLink } from "@/components/detail/talk-view";
import { TravelFromMe } from "@/components/detail/travel-from-me";
import { SiteMap } from "@/components/map/site-map";
import { Comments } from "@/components/community/comments";
import { VoteButtons } from "@/components/community/vote-buttons";
import type { MapPoint } from "@/components/map/gl";
import { Changelog } from "@/components/detail/changelog";
import { BeforeValue, ChangedFacts } from "@/components/detail/diff-parts";
import type { FieldChange } from "@/lib/doc/diff";
import { TAG_LABEL } from "@/lib/labels";
import type { Version } from "@/lib/version";

/** Drop the hero image from the body so it is not shown twice. */
export function withoutImage(blocks: Block[], src: string | undefined): Block[] {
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

type Props = {
  page: EntryDetail;
  summary: EntrySummary | null;
  /** Other places near this one, for the map. */
  nearby?: MapPoint[];
  /** The page's and the archive's pictures, for the photo timeline of dive sites and wrecks (lib/content/archive-files.ts). */
  pictures?: TimelinePicture[];
  /** Rendering an unsaved edit: no live data, no map, no edit links. */
  preview?: boolean;
  /** A version from the history (with `preview`): the facts that changed against the version compared with, none when shown alone. */
  changes?: FieldChange[];
  /** Every version of the page, newest first, for the changelog. */
  versions?: Version[];
  /** The page's discussion (components/detail/talk-view.tsx). */
  talk?: { slug: string; exists: boolean } | null;
};

export function EntryView({ page, summary, nearby = [], pictures = [], preview = false, changes, versions, talk = null }: Props) {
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
  const changed = new Map((changes ?? []).map((change) => [change.key, change]));
  const tagChange = changed.get("tags");
  const hero = page.image ? heroFit(page.image) : null;

  return (
    <article className="w-full pb-16">
      {/* The title band: the lead picture across it when it is big enough, else beside the title (components/detail/parts.tsx). */}
      <header className="title-band">
        <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-5 sm:px-6 sm:pt-6">
          {preview ? null : (
            <Breadcrumbs
              items={[
                { href: "/oversikt", label: "Oversikt" },
                { href: `/oversikt?vis=${tab}`, label: tabLabel },
                ...(region?.county ? [{ href: `/oversikt?vis=${tab}&fylke=${encodeURIComponent(region.county)}`, label: region.county }] : []),
              ]}
            />
          )}
          <div className={cn("flex flex-col gap-x-12 gap-y-6", !preview && "mt-4", hero === "framed" && "lg:flex-row lg:items-end lg:justify-between")}>
            {page.image ? (
              <div className={cn("min-w-0", hero === "framed" && "lg:order-last", changed.has("image") && "diff-frame-ins rounded-xl")}>
                <PageHero image={page.image} caption={page.imageCaption} />
              </div>
            ) : null}
            <div className="min-w-0 max-w-3xl">
              <h1 className="text-balance break-words font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">{page.title}</h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <KindBadge kind={page.kind} />
                {place ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-4" aria-hidden />
                    {place}
                  </span>
                ) : null}
              </p>
              {preview ? null : (
                <div className="mt-5 flex flex-wrap items-start gap-2">
                  <VoteButtons slug={page.slug} />
                  {talk ? <TalkLink talk={talk} /> : null}
                  <Link href={editHref} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-ink no-underline hover:bg-muted">
                    <Pencil className="size-4" aria-hidden />
                    Rediger
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* The second row takes the sidebar's extra height, so the text starts right under the key facts. */}
      <div className="mx-auto mt-8 grid w-full max-w-6xl grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] lg:gap-x-12">
        <div className="min-w-0 space-y-8 lg:col-start-1">
          <Warnings page={page} />
          {isDive ? <DiveFacts page={page} summary={preview ? null : summary} changed={changed} /> : <GasAndHours page={page} />}
          {infoTags.length > 0 || tagChange?.removed?.length ? (
            <ul className="-mt-4 flex flex-wrap gap-1.5" aria-label="Kjennetegn">
              {infoTags.map((tag) => (
                <li key={tag} className={tagChange?.added?.includes(TAG_LABEL[tag]) ? "diff-frame-ins rounded-full" : undefined}>
                  <TagBadge tag={tag} />
                </li>
              ))}
              {tagChange?.removed?.map((label) => (
                <li key={label} className="inline-flex h-7 items-center rounded-full px-1 text-sm">
                  <del className="diff-del">{label}</del>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <aside className="min-w-0 space-y-6 lg:col-start-2 lg:row-span-2 lg:row-start-1" aria-label="Kart, forhold og kontakt">
          {changes ? <ChangedFacts changes={changes} /> : null}
          {hasPosition ? (
            <PositionBlock page={page} summary={summary} nearby={nearby} preview={preview} past={changes !== undefined} moved={changed.get("position")} />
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
          {isDive && hasPosition && !preview ? <ConditionsSection slug={page.slug} coastal={!freshwater} /> : null}
          {page.contact ? <ContactBlock page={page} /> : null}
        </aside>

        <div className="min-w-0 space-y-12 lg:col-start-1">
          {blocks.length > 0 ? (
            <section aria-label="Beskrivelse">
              {blocks[0]?.type !== "heading" ? <SectionHeading className="mb-4">Beskrivelse</SectionHeading> : null}
              <WikiContent blocks={blocks} className="[&>h2:first-child]:mt-0" />
            </section>
          ) : null}

          <FactSections page={page} lifeChange={changed.get("life")} />

          {preview ? null : <Comments slug={page.slug} checkins={isDive} pictures={pictures} />}

          {preview ? null : <PageFooter page={page} versions={versions} />}
        </div>
      </div>
    </article>
  );
}

/* Key facts ------------------------------------------------------------------- */

function Fact({
  label,
  children,
  detail,
  muted,
  className,
  change,
}: {
  label: ReactNode;
  children: ReactNode;
  detail?: ReactNode;
  muted?: boolean;
  className?: string;
  /** In a comparison: this fact changed. */
  change?: FieldChange;
}) {
  return (
    <div className={cn("min-w-0", change && "diff-cell-ins -m-2 rounded-lg p-2", className)}>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 text-base font-semibold leading-6", muted ? "font-medium text-muted-foreground" : "text-ink")}>{children}</dd>
      {detail ? <dd className="mt-0.5 text-xs leading-5 text-muted-foreground [&_a]:text-link [&_a]:underline">{detail}</dd> : null}
      {change ? (
        <dd>
          <BeforeValue change={change} />
        </dd>
      ) : null}
    </div>
  );
}

/** How a depth value is meant: a range is shallowest to deepest; one number is not specified further. */
function depthDetail(depth: EntryDetail["depth"]): string | undefined {
  if (!depth) return undefined;
  if (depth.min !== null && depth.max !== null && depth.min !== depth.max) return depth.open ? "Grunnest – dypest, og dypere" : "Grunnest – dypest";
  if (depth.max !== null) return depth.open ? "Og dypere" : "Uklart om grunnest eller dypest";
  return `«${depth.raw}»`;
}

function DiveFacts({ page, summary, changed }: { page: EntryDetail; summary: EntrySummary | null; changed: Map<string, FieldChange> }) {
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
    walkDetail = "Anslått fra avstand til vei";
  } else if (travel && travel.roadDistance > MAX_WALK_DISTANCE) {
    walkValue = "Langt fra vei";
    walkDetail = `Over ${formatNumber(MAX_WALK_DISTANCE / 1000)} km i luftlinje til nærmeste bilvei`;
  }

  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-b border-border pb-6 sm:grid-cols-3">
      <Fact
        label="Nivå"
        change={changed.get("level")}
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
      <Fact label="Dybde" change={changed.get("depth")} muted={!depth} detail={depth ? depthDetail(page.depth) : undefined}>
        {depth ?? (page.depth?.raw ? `«${page.depth.raw}»` : "Ikke oppgitt")}
      </Fact>
      <Fact label="Adkomst" change={changed.get("access")} muted={!access}>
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

function FactSections({ page, lifeChange }: { page: EntryDetail; lifeChange?: FieldChange }) {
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
              {page.life.map((name) => {
                const mark = lifeChange?.added?.includes(name) ? "ins" : lifeChange?.removed?.includes(name) ? "del" : undefined;
                return (
                  <li key={name} className={cn("inline-flex h-7 items-center rounded-full bg-muted px-3 text-sm", mark && `diff-${mark}`)}>
                    {name}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
    </section>
  );
}

/* Map column ---------------------------------------------------------------- */

function PositionBlock({
  page,
  summary,
  nearby,
  preview,
  past = false,
  moved,
}: {
  page: EntryDetail;
  summary: EntrySummary | null;
  nearby: MapPoint[];
  preview: boolean;
  /** A version from the history: no map. */
  past?: boolean;
  moved?: FieldChange;
}) {
  const lat = page.lat!;
  const lon = page.lon!;
  const gps = page.facts.find((fact) => fact.key === "gps");
  const isDive = page.kind === "dive_site" || page.kind === "wreck";
  const kind = page.kind === "article" ? "dive_site" : page.kind;
  return (
    <section aria-label="Posisjon" className={moved ? "diff-cell-ins -m-2 rounded-xl p-2" : undefined}>
      {past ? null : preview ? (
        <div className="grid aspect-[4/3] place-items-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">Kartet vises etter lagring</div>
      ) : (
        <SiteMap point={{ slug: page.slug, title: page.title, kind, level: page.level?.min ?? null, lat, lon }} nearby={nearby} />
      )}
      <div className={cn("flex items-start justify-between gap-3", !past && "mt-3")}>
        <p className="text-sm font-semibold leading-5 text-ink tabular">
          {formatDegreesMinutes(lat, "lat")}
          <br />
          {formatDegreesMinutes(lon, "lon")}
          <span className="mt-1 block text-xs font-normal text-muted-foreground">
            {formatCoordinate(lat, "lat")}, {formatCoordinate(lon, "lon")}
          </span>
          <BeforeValue change={moved} />
        </p>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <Link href={`/?sted=${encodeURIComponent(page.slug)}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-ink no-underline hover:bg-muted">
            <MapIcon className="size-3.5" aria-hidden />
            Finn i kart
          </Link>
          <a href={directionsUrl(lat, lon)} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-ink no-underline hover:bg-muted">
            <Navigation className="size-3.5" aria-hidden />
            Google Maps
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
    <div className="grid gap-x-10 gap-y-6 border-b border-border pb-6 sm:grid-cols-2">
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

export function PageFooter({ page, versions }: { page: EntryDetail; versions?: Version[] }) {
  const updated = formatDate(page.updatedAt);
  if (versions && versions.length > 0) {
    return (
      <footer className="border-t border-border pt-4 text-sm">
        <Changelog slug={page.slug} versions={versions} />
      </footer>
    );
  }
  return (
    <footer className="border-t border-border pt-5 text-sm text-muted-foreground">
      <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {updated ? <span>Sist oppdatert {updated}</span> : null}
        <Link href={`/wiki/${encodeURIComponent(page.slug)}/historikk`} className="inline-flex items-center gap-1.5 font-semibold text-link underline underline-offset-2">
          <History className="size-3.5" aria-hidden />
          Historikk
        </Link>
      </p>
    </footer>
  );
}
