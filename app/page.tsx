import { Waves } from "lucide-react";
import { DiveMapShell } from "@/components/dive-map-shell";
import { GhostLink } from "@/components/ui";
import { getSiteSummaries } from "@/lib/db";

const TAGLINES: [string, string][] = [
  ["ingen dykkar", "som deg"],
];

function Tagline() {
  const [line1, line2] = TAGLINES[Math.floor(Math.random() * TAGLINES.length)];
  return (
    <div className="ml-auto text-right">
      <p className="text-[9px] font-bold uppercase tracking-widest text-primary-foreground/60 leading-tight">{line1}</p>
      <p className="text-[9px] font-bold uppercase tracking-widest text-primary-foreground/60 leading-tight">{line2}</p>
    </div>
  );
}

export default async function HomePage() {
  const sites = await getSiteSummaries();

  return (
    <main className="flex h-dvh flex-col">
      <header className="site-header flex shrink-0 items-center gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <Waves className="size-[18px] text-primary-foreground/50" aria-hidden />
          <span className="text-sm font-semibold text-primary-foreground">Dykkepedia</span>
        </div>
        <GhostLink href="/wiki/Forside" variant="ghost">Om</GhostLink>
        <a
          href="https://ndf.no/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center rounded-md px-3 text-sm font-semibold text-primary-foreground/75 transition hover:bg-white/10 hover:text-primary-foreground"
        >
          NDF
        </a>
        <Tagline />
      </header>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <DiveMapShell sites={sites} />
      </div>
    </main>
  );
}
