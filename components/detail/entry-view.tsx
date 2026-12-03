import { Check, ExternalLink, Globe, Mail, MapPin, Navigation, Phone, X } from "lucide-react";
import Link from "next/link";
import { CMAS_LEVELS, depthExceedsLevel } from "@/lib/cmas";
import type { EntryDetail, EntrySummary, Tag } from "@/lib/content/types";
import type { Block } from "@/lib/wikitext/types";
import { tabForKind, OVERVIEW_TABS } from "@/lib/filters";
import { formatAccess, formatDate, formatDepth, formatNumber } from "@/lib/format";
import { MAX_WALK_DISTANCE, directionsUrl, formatCoordinate, formatDegreesMinutes, formatDuration, norgeskartUrl, walkMinutes } from "@/lib/geo";
import { DIVE_FIELDS, HANDLED_FIELDS, LOSS_FIELDS, VESSEL_FIELDS } from "@/lib/labels";
import { Callout, KindBadge, LevelRange, TagBadge } from "@/components/ui";
import { ConditionsPanel } from "@/components/conditions/conditions-panel";
import { InlineContent, WikiContent } from "@/components/wiki-content";
import { Breadcrumbs, FactTable, HeroImage, KeyFact, SectionHeading, SideCard } from "@/components/detail/parts";
import { TravelFromMe } from "@/components/detail/travel-from-me";

/** Letters and digits only, for "is this the same value written differently". */
const comparable = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "").replace(/m$/, "");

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

/** Facts that the key-facts grid or the sidebar already shows. */
const SHOWN_ELSEWHERE = new Set(["dykkedybde", "tilgjengelighet", "parkering", "liv", "gps"]);

export function EntryView({ page, summary }: { page: EntryDetail; summary: EntrySummary | null }) {
  const kind = page.kind === "article" ? "dive_site" : page.kind;
  const isDive = kind === "dive_site" || kind === "wreck";
  const tab = tabForKind(kind);
  const tabLabel = OVERVIEW_TABS.find((item) => item.id === tab)?.label ?? "Oversikt";
  const region = summary?.region;
  const place = [region?.municipality, region?.county].filter(Boolean).join(", ");
  const hasPosition = page.lat !== null && page.lon !== null;
  const freshwater = page.tags.includes("freshwater") || page.tags.includes("altitude");
  const infoTags = page.tags.filter((tag) => !WARNING_TAGS.includes(tag));
  const updated = formatDate(page.updatedAt);
  const blocks = withoutImage(page.blocks, page.image?.src);

  return (
    <article className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
      <Breadcrumbs
        items={[
          { href: "/oversikt", label: "Oversikt" },
          { href: `/oversikt?vis=${tab}`, label: tabLabel },
          ...(region?.county ? [{ href: `/oversikt?vis=${tab}&fylke=${encodeURIComponent(region.county)}`, label: region.county }] : []),
        ]}
      />

      <header className="mt-4 max-w-3xl">
        <KindBadge kind={page.kind} />
        <h1 className="mt-1.5 text-balance font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">{page.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {place ? (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4" aria-hidden />
              {place}
            </span>
          ) : null}
          {updated ? <span>Sist endret {updated}</span> : null}
        </p>
        {infoTags.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Kjennetegn">
            {infoTags.map((tag) => (
              <li key={tag}>
                <TagBadge tag={tag} />
              </li>
            ))}
          </ul>
        ) : null}
      </header>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-x-12">
        <div className="min-w-0 space-y-6 lg:col-start-1">
          {page.image ? <HeroImage image={page.image} caption={page.imageCaption} /> : null}
          {isDive ? <DiveFacts page={page} summary={summary} /> : <GasAndHours page={page} />}
          <Warnings page={page} />
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          {hasPosition ? <PositionCard page={page} summary={summary} /> : null}
          {page.contact ? <ContactCard page={page} /> : null}
          <SourceCard page={page} />
        </aside>

        <div className="min-w-0 space-y-12 lg:col-start-1">
          {isDive && hasPosition ? (
            <section aria-labelledby="forhold">
              <SectionHeading id="forhold">Forhold nå</SectionHeading>
              <p className="mb-5 mt-1 text-sm text-muted-foreground">
                {freshwater
                  ? "Ferskvann: vi viser vær og nedbør, men ikke tidevann og havvarsel."
                  : page.tags.includes("abroad")
                    ? "Vær og sjø fra modellene. Tidevann finnes bare for norskekysten."
                    : "Vær, sjø og tidevann for posisjonen."}
              </p>
              <ConditionsPanel slug={page.slug} coastal={!freshwater} />
            </section>
          ) : null}

          {blocks.length > 0 ? (
            <section aria-label="Beskrivelse">
              {blocks[0]?.type !== "heading" ? <SectionHeading className="mb-4">Beskrivelse</SectionHeading> : null}
              <WikiContent blocks={blocks} className="[&>h2:first-child]:mt-0" />
            </section>
          ) : null}

          <FactSections page={page} />
        </div>
      </div>
    </article>
  );
}

function DiveFacts({ page, summary }: { page: EntryDetail; summary: EntrySummary | null }) {
  const level = page.level;
  const minLevel = level?.min ? CMAS_LEVELS[level.min] : null;
  const depth = formatDepth(page.depth);
  const access = formatAccess(page.access);
  const travel = summary?.travel ?? null;
  const shore = Boolean(page.access?.shore);
  const walk = walkMinutes(travel?.roadDistance, shore);

  let walkValue = "Ukjent";
  let walkDetail: string | undefined;
  if (page.access && !page.access.shore) {
    walkValue = "Båtdykk";
    walkDetail = "Ingen gange fra land";
  } else if (walk !== null) {
    walkValue = walk <= 1 ? "Rett ved veien" : `ca. ${walk} min`;
    walkDetail = "Anslag ut fra avstand til nærmeste bilvei";
  } else if (travel && travel.roadDistance > MAX_WALK_DISTANCE) {
    walkValue = "Langt fra vei";
    walkDetail = `Over ${formatNumber(MAX_WALK_DISTANCE / 1000)} km i luftlinje til nærmeste bilvei`;
  }

  return (
    <div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
        <KeyFact
          label="Sertifisering"
          muted={!minLevel}
          detail={
            minLevel ? (
              <>
                Fra {minLevel.name}
                {minLevel.equivalents ? ` / ${minLevel.equivalents}` : ""}. <Link href="/om#sertifisering">Om nivåene</Link>
              </>
            ) : undefined
          }
        >
          {level && level.levels.length > 0 ? <LevelRange levels={level.levels} /> : "Ikke oppgitt"}
        </KeyFact>
        <KeyFact label={page.kind === "wreck" ? "Dybde på vraket" : "Dybde"} muted={!depth} detail={page.depth && depth && comparable(page.depth.raw) !== comparable(depth) ? `Oppgitt: «${page.depth.raw}»` : undefined}>
          {depth ?? "Ikke oppgitt"}
        </KeyFact>
        <KeyFact label="Adkomst" muted={!access} detail={page.access?.raw && comparable(page.access.raw) !== comparable(access ?? "") ? `Oppgitt: «${page.access.raw}»` : undefined}>
          {access ?? "Ikke oppgitt"}
        </KeyFact>
        <KeyFact label="Kjøretid" muted={!travel} detail={travel ? `fra ${travel.city} sentrum, ${formatNumber(travel.driveKm, 0)} km` : "Ingen kjørerute i nærheten"}>
          {travel ? formatDuration(travel.driveMinutes) : "Ukjent"}
        </KeyFact>
        <KeyFact label="Gange" muted={walkValue === "Ukjent"} detail={walkDetail}>
          {walkValue}
        </KeyFact>
        <KeyFact label="Parkering" muted={!page.parking}>
          {page.parking ? <InlineContent nodes={page.parking} /> : "Ikke oppgitt"}
        </KeyFact>
      </dl>
      {level?.conflict && level.raw ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Nivå er satt sammen av infoboksen («{level.raw}») og sidens kategorier, som ikke sier helt det samme.
        </p>
      ) : null}
    </div>
  );
}

function Warnings({ page }: { page: EntryDetail }) {
  const minDepth = page.depth?.min ?? null;
  const exceeded = depthExceedsLevel(minDepth, page.level?.min ?? null);
  const levelName = page.level?.min ? CMAS_LEVELS[page.level.min].name : null;
  const items = [];

  if (page.tags.includes("diving_banned")) {
    items.push(
      <Callout key="ban" tone="danger" title="Dykkeforbud">
        Siden oppgir at det er dykkeforbud her. Sjekk gjeldende regler hos kommunen eller havnevesenet før du planlegger dykk.
      </Callout>
    );
  }
  if (page.tags.includes("not_diveable")) {
    items.push(
      <Callout key="nodive" tone="warn" title="Ikke dykkbart">
        Siden oppgir at stedet ikke kan dykkes.
      </Callout>
    );
  }
  if (page.tags.includes("not_found")) {
    items.push(
      <Callout key="notfound" tone="warn" title={page.kind === "wreck" ? "Vraket er ikke funnet" : "Ikke funnet"}>
        Posisjonen er usikker eller ukjent.
      </Callout>
    );
  }
  if (page.tags.includes("closed")) {
    items.push(
      <Callout key="closed" tone="warn" title="Nedlagt">
        Siden oppgir at virksomheten er lagt ned.
      </Callout>
    );
  }
  if (exceeded !== null && levelName) {
    items.push(
      <Callout key="depth" tone="warn" title={`Dypere enn ${levelName}`}>
        Siden er merket {levelName}, men den grunneste delen er {formatNumber(minDepth ?? 0)} m. {levelName} er sertifisert ned til {exceeded} m. Planlegg etter din egen
        sertifisering og erfaring.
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

function PositionCard({ page, summary }: { page: EntryDetail; summary: EntrySummary | null }) {
  const lat = page.lat!;
  const lon = page.lon!;
  const gps = page.facts.find((fact) => fact.key === "gps");
  const isDive = page.kind === "dive_site" || page.kind === "wreck";
  const travel = summary?.travel;
  return (
    <SideCard title="Posisjon">
      <p className="text-sm font-semibold text-ink tabular">
        {formatDegreesMinutes(lat, "lat")}
        <br />
        {formatDegreesMinutes(lon, "lon")}
      </p>
      <p className="mt-1 text-xs text-muted-foreground tabular">
        {formatCoordinate(lat, "lat")}, {formatCoordinate(lon, "lon")}
      </p>
      {gps ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Oppgitt i kilden: <InlineContent nodes={gps.value} />
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={`/?sted=${encodeURIComponent(page.slug)}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          <MapPin className="size-4" aria-hidden />
          Vis i kartet
        </Link>
        <a href={directionsUrl(lat, lon)} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted">
          <Navigation className="size-4" aria-hidden />
          Rute
        </a>
        <a href={norgeskartUrl(lat, lon)} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted">
          Norgeskart
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
      {isDive ? (
        <div className="mt-4 space-y-2 border-t border-border pt-3">
          {travel ? (
            <p className="text-sm text-muted-foreground">
              <strong className="font-semibold text-ink">{formatDuration(travel.driveMinutes)}</strong> med bil fra {travel.city} sentrum
            </p>
          ) : null}
          <TravelFromMe slug={page.slug} shore={Boolean(page.access?.shore)} />
        </div>
      ) : null}
    </SideCard>
  );
}

function ContactCard({ page }: { page: EntryDetail }) {
  const contact = page.contact!;
  const rows = [
    contact.website ? { icon: Globe, href: contact.website, label: contact.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), external: true } : null,
    contact.facebook ? { icon: Globe, href: contact.facebook, label: "Facebook", external: true } : null,
    contact.phone ? { icon: Phone, href: `tel:${contact.phone.replace(/[^\d+]/g, "")}`, label: contact.phone, external: false } : null,
    contact.email ? { icon: Mail, href: `mailto:${contact.email}`, label: contact.email, external: false } : null,
  ].filter((row) => row !== null);
  if (rows.length === 0 && !contact.visitAddress && !contact.postAddress && !contact.orgNumber) return null;
  return (
    <SideCard title="Kontakt">
      <ul className="space-y-2 text-sm">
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
    </SideCard>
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
    <div className="grid gap-4 sm:grid-cols-2">
      {anyGas ? (
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Gassfylling</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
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
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Åpningstider</h2>
          <dl className="mt-3 space-y-1 text-sm">
            {page.openingHours.map((row) => (
              <div key={row.label} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="text-right font-semibold tabular">{row.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">Fra arkivet – kan være utdatert.</p>
        </section>
      ) : null}
    </div>
  );
}

function FactSections({ page }: { page: EntryDetail }) {
  const byKey = new Map(page.facts.map((fact) => [fact.key, fact]));
  const pick = (keys: readonly string[], skip: Set<string> = new Set()) =>
    keys.filter((key) => byKey.has(key) && !skip.has(key)).map((key) => byKey.get(key)!);
  const isWreck = page.kind === "wreck";

  const vessel = isWreck ? pick(VESSEL_FIELDS) : [];
  const loss = isWreck ? pick(LOSS_FIELDS) : [];
  // `dybde` is draught on wrecks (in "Om skipet") and water depth elsewhere (in the key facts).
  const dive = pick(DIVE_FIELDS, new Set([...SHOWN_ELSEWHERE, "dybde"]));
  const used = new Set([...vessel, ...loss, ...dive].map((fact) => fact.key));
  const rest = page.facts.filter((fact) => !used.has(fact.key) && !HANDLED_FIELDS.has(fact.key) && !SHOWN_ELSEWHERE.has(fact.key) && fact.key !== "dybde");

  if (vessel.length + loss.length + dive.length + rest.length === 0 && page.life.length === 0) return null;

  return (
    <section aria-labelledby="fakta" className="space-y-8">
      <SectionHeading id="fakta">Fakta</SectionHeading>
      <div className="grid gap-8 md:grid-cols-2">
        <FactTable title="Om skipet" rows={vessel} />
        <FactTable title="Forliset" rows={loss} />
        <FactTable title="Om dykket" rows={dive} />
        <FactTable title="Annet" rows={rest} />
      </div>
      {page.life.length > 0 ? (
        <div>
          <h3 className="font-display text-lg font-bold text-ink">Liv du kan se</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {page.life.map((name) => (
              <li key={name} className="inline-flex h-7 items-center rounded-full bg-muted px-3 text-sm">
                {name}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

export function SourceCard({ page }: { page: EntryDetail }) {
  const updated = formatDate(page.updatedAt);
  const levelCategories = /^nivå/i;
  const categories = page.categories.filter((category) => !levelCategories.test(category));
  return (
    <SideCard title="Kilde">
      <p className="text-sm leading-6 text-muted-foreground">
        Fra Dykkepedia-arkivet{updated ? <>, sist endret {updated}</> : null}. Forhold og regler kan ha endret seg siden.
      </p>
      <a
        href={`https://dykkepedia.com/wiki/${encodeURIComponent(page.slug)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-link underline"
      >
        Originalsiden
        <ExternalLink className="size-3.5" aria-hidden />
      </a>
      {categories.length > 0 ? (
        <ul className="mt-4 flex flex-wrap gap-1.5 border-t border-border pt-3" aria-label="Kategorier">
          {categories.map((category) => (
            <li key={category}>
              <Link href={`/oversikt?kategori=${encodeURIComponent(category)}`} className="inline-flex h-7 items-center rounded-full border border-border px-2.5 text-xs font-semibold text-foreground hover:bg-muted">
                {category}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </SideCard>
  );
}
