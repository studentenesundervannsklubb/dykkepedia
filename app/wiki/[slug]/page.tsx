import { ArrowLeft, CalendarDays, MapPin } from "lucide-react";
import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { WikiRenderer } from "@/components/wiki-renderer";
import { WeatherPanel } from "@/components/weather-panel";
import { Footer } from "@/components/footer";
import { GhostLink, Pill, Surface } from "@/components/ui";
import { getPageBySlug } from "@/lib/db";
import { formatCoordinate, slugifyTitle } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPageBySlug(slug);
  return { title: page ? `${page.title} | Dykkepedia` : "Dykkepedia" };
}

export default async function WikiPage({ params }: Props) {
  const { slug } = await params;
  const page = await getPageBySlug(slug);
  if (!page) notFound();
  if (page.redirectTitle) redirect(`/wiki/${encodeURIComponent(slugifyTitle(page.redirectTitle))}`);

  const facts = factsFor(page.infobox);

  return (
    <main className="min-h-dvh">
      <header className="site-header flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <GhostLink href="/" variant="ghost" className="gap-2">
          <ArrowLeft className="size-4" aria-hidden />
          Kart
        </GhostLink>
        <GhostLink href="/wiki/Forside" variant="ghost">Om</GhostLink>
      </header>
      <article className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="order-last min-w-0 lg:order-first">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Pill>{labelFor(page.kind)}</Pill>
            {page.updatedAt ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                <CalendarDays className="size-3.5" aria-hidden />
                {new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium" }).format(new Date(page.updatedAt))}
              </span>
            ) : null}
          </div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{page.title}</h1>
          {page.lat && page.lon ? (
            <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <MapPin className="size-4" aria-hidden />
              {formatCoordinate(page.lat, "lat")}, {formatCoordinate(page.lon, "lon")}
            </p>
          ) : null}
          <div className="mt-8 rounded-lg border border-border bg-white p-5 shadow-sm sm:p-7">
            <WikiRenderer blocks={page.content} images={page.images} />
          </div>
        </div>
        <aside className="order-first space-y-4 lg:order-last">
          {facts.length > 0 ? (
            <Surface className="p-4">
              <h2 className="text-lg font-bold">Fakta</h2>
              <dl className="mt-4 space-y-3">
                {facts.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[120px_1fr] gap-3 text-sm">
                    <dt className="font-semibold text-muted-foreground">{label}</dt>
                    <dd className="font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
            </Surface>
          ) : null}
          {page.lat && page.lon ? (
            <Suspense fallback={null}>
              <WeatherPanel lat={page.lat} lon={page.lon} />
            </Suspense>
          ) : null}
          {page.categories.length > 0 ? (
            <Surface className="p-4">
              <h2 className="text-lg font-bold">Kategorier</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {page.categories.map((category) => (
                  <Pill key={category}>{category.replaceAll("_", " ")}</Pill>
                ))}
              </div>
            </Surface>
          ) : null}
        </aside>
      </article>
      <Footer />
    </main>
  );
}

function factsFor(infobox: Record<string, string>) {
  const labels: Array<[string, string[]]> = [
    ["Nivå", ["nivå"]],
    ["Tilgjengelighet", ["tilgjengelighet"]],
    ["Parkering", ["parkering"]],
    ["Dybde", ["dybde", "dykkedybde"]],
    ["Bunn", ["bunn"]],
    ["Liv", ["liv"]],
    ["Type", ["type"]],
    ["Bygget", ["bygget"]],
    ["Forlis", ["forlis"]],
    ["Adresse", ["besokadresse", "postadresse"]],
    ["Gass", ["luft", "nitrox", "trimix", "argon"]],
  ];
  return labels.flatMap(([label, keys]) => {
    const values = keys.map((key) => infobox[key]).filter(Boolean);
    return values.length > 0 ? ([[label, values.join(", ")]] as Array<[string, string]>) : [];
  });
}

function labelFor(kind: string) {
  if (kind === "dive_site") return "Dykkeplass";
  if (kind === "wreck") return "Vrak";
  if (kind === "club") return "Klubb";
  if (kind === "shop") return "Butikk";
  if (kind === "lodging") return "Overnatting";
  return "Artikkel";
}
