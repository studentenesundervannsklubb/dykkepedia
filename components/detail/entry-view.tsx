import { Check, Globe, History, Mail, Map as MapIcon, MapPinOff, Navigation, Pencil, Phone, X } from "lucide-react";
import Link from "next/link";
import { CMAS_LEVELS } from "@/lib/cmas";
import type { EntryDetail, EntrySummary } from "@/lib/content/types";
import type { TimelinePicture } from "@/lib/checkins/timeline";
import type { Block } from "@/lib/doc/model";
import { formatAccess, formatDate, formatDepth, formatNumber } from "@/lib/format";
import { MAX_WALK_DISTANCE, directionsUrl, formatDuration, walkMinutes } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { LevelRange, TagBadge } from "@/components/ui";
import { ConditionsSection } from "@/components/conditions/conditions-section";
import { InlineContent, WikiContent } from "@/components/wiki-content";
import { FactTable, HeroImage, SectionHeading } from "@/components/detail/parts";
import { Coordinates, EntryShell, FACT_GROUP_TITLE, FactCell, GAS_TAGS, KEY_FACTS_CLASS, WARNING_TAGS, Warnings, depthDetail, groupFacts } from "@/components/detail/entry-layout";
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
  const hasPosition = page.lat !== null && page.lon !== null;
  const freshwater = page.tags.includes("freshwater") || page.tags.includes("altitude");
  const infoTags = page.tags.filter((tag) => !WARNING_TAGS.includes(tag) && !(page.gas && GAS_TAGS.includes(tag)));
  const blocks = withoutImage(page.blocks, page.image?.src);
  const editHref = `/wiki/${encodeURIComponent(page.slug)}/rediger`;
  const changed = new Map((changes ?? []).map((change) => [change.key, change]));
  const tagChange = changed.get("tags");

  return (
    <EntryShell
      kind={kind}
      title={page.title}
      summary={summary}
      breadcrumbs={!preview}
      actions={
        preview ? null : (
          <>
            <VoteButtons slug={page.slug} />
            {talk ? <TalkLink talk={talk} /> : null}
            <Link href={editHref} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-ink no-underline hover:bg-muted">
              <Pencil className="size-4" aria-hidden />
              Rediger
            </Link>
          </>
        )
      }
      top={
        <>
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
        </>
      }
      aside={
        <>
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
          {page.image ? (
            <div className={changed.has("image") ? "diff-frame-ins rounded-xl" : undefined}>
              <HeroImage image={page.image} caption={page.imageCaption} sizes="(min-width: 1024px) 340px, 100vw" preload={!hasPosition} />
            </div>
          ) : null}
          {page.contact ? <ContactBlock page={page} /> : null}
        </>
      }
      body={
        <>
          {blocks.length > 0 ? (
            <section aria-label="Beskrivelse">
              {blocks[0]?.type !== "heading" ? <SectionHeading className="mb-4">Beskrivelse</SectionHeading> : null}
              <WikiContent blocks={blocks} className="[&>h2:first-child]:mt-0" />
            </section>
          ) : null}

          <FactSections page={page} lifeChange={changed.get("life")} />

          {preview ? null : <Comments slug={page.slug} checkins={isDive} pictures={pictures} />}

          {preview ? null : <PageFooter page={page} versions={versions} />}
        </>
      }
    />
  );
}

/* Key facts ------------------------------------------------------------------- */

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
    <dl className={KEY_FACTS_CLASS}>
      <FactCell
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
      </FactCell>
      <FactCell label="Dybde" change={changed.get("depth")} muted={!depth} detail={depth ? depthDetail(page.depth) : undefined}>
        {depth ?? (page.depth?.raw ? `«${page.depth.raw}»` : "Ikke oppgitt")}
      </FactCell>
      <FactCell label="Adkomst" change={changed.get("access")} muted={!access}>
        {access ?? (page.access?.raw || "Ikke oppgitt")}
      </FactCell>
      <FactCell label="Kjøretid" muted={!travel} detail={travel ? `Fra ${travel.city} sentrum, ${formatNumber(travel.driveKm, 0)} km` : undefined}>
        {travel ? formatDuration(travel.driveMinutes) : "Ukjent"}
      </FactCell>
      <FactCell label="Gange" muted={!walkValue} detail={walkDetail}>
        {walkValue ?? "Ukjent"}
      </FactCell>
      <FactCell label="Parkering" muted={!page.parking}>
        {page.parking ? <InlineContent nodes={page.parking} /> : "Ikke oppgitt"}
      </FactCell>
    </dl>
  );
}

function FactSections({ page, lifeChange }: { page: EntryDetail; lifeChange?: FieldChange }) {
  const groups = groupFacts(page.facts, page.kind);
  const { vessel, loss, dive, rest } = groups;

  if (vessel.length + loss.length + dive.length + rest.length === 0 && page.life.length === 0) return null;

  return (
    <section aria-labelledby="fakta">
      <SectionHeading id="fakta" className="mb-4">
        Fakta
      </SectionHeading>
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        {(["vessel", "loss", "dive", "rest"] as const).map((group) => (
          <FactTable key={group} title={FACT_GROUP_TITLE(group, page.kind)} rows={groups[group]} />
        ))}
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
        <Coordinates lat={lat} lon={lon}>
          <BeforeValue change={moved} />
        </Coordinates>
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
