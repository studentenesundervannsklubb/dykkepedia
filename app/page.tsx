import { Compass, MapPinned, Waves } from "lucide-react";
import { DiveMapShell } from "@/components/dive-map-shell";
import { GhostLink, Pill } from "@/components/ui";
import { getSiteSummaries, type SiteSummary } from "@/lib/db";

export default function HomePage() {
  const sites = getSiteSummaries();
  const counts = countKinds(sites);

  return (
    <main className="min-h-dvh">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Waves className="size-5" aria-hidden />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-normal">Dykkepedia</h1>
            <p className="text-sm text-muted-foreground">Dykking i Norge</p>
          </div>
        </div>
        <GhostLink href="/wiki/Forside">Wiki</GhostLink>
      </header>

      <section className="mx-auto grid w-full max-w-7xl gap-4 px-4 pb-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-h-[calc(100dvh-112px)] overflow-hidden rounded-lg border border-border bg-white shadow-panel">
          <DiveMapShell sites={sites} />
        </div>
        <aside className="flex flex-col gap-3 lg:pt-2">
          <div className="rounded-lg border border-border bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <MapPinned className="size-4" aria-hidden />
              Kartoversikt
            </div>
            <p className="mt-2 text-3xl font-bold">{sites.length}</p>
            <p className="text-sm text-muted-foreground">steder med posisjon</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Pill>{counts.dive_site} dykkeplasser</Pill>
              <Pill>{counts.wreck} vrak</Pill>
              <Pill>{counts.club} klubber</Pill>
              <Pill>{counts.shop} butikker</Pill>
              <Pill>{counts.gas} gassfylling</Pill>
            </div>
          </div>
          <div className="rounded-lg border border-border bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <Compass className="size-4" aria-hidden />
              Nær deg
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Kartet kan bruke posisjonen din til å sortere steder etter avstand. Søket og filtrene fungerer også uten posisjonstilgang.
            </p>
          </div>
        </aside>
      </section>
    </main>
  );
}

function countKinds(sites: SiteSummary[]) {
  return sites.reduce(
    (acc, site) => ({ ...acc, [site.kind]: (acc[site.kind as keyof typeof acc] ?? 0) + 1 }),
    { dive_site: 0, wreck: 0, club: 0, shop: 0, gas: sites.filter((site) => site.hasGasFilling).length }
  );
}
