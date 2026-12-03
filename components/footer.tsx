import { Phone } from "lucide-react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border bg-card">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:px-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className="font-display text-base font-bold text-ink">Dykkepedia</p>
          <p className="mt-2 max-w-sm leading-6 text-muted-foreground">
            Dykkesteder, vrak, klubber og kunnskap om dykking i Norge, bygget på Dykkepedia-arkivet.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-lg bg-danger-soft px-3 py-2 font-semibold text-danger-ink">
            <Phone className="size-4" aria-hidden />
            Dykkerulykke? Ring <a href="tel:113" className="underline">113</a>
          </p>
        </div>
        <nav aria-label="Bunnmeny">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Sider</p>
          <ul className="mt-3 space-y-2">
            <li>
              <Link href="/" className="hover:underline">
                Kart
              </Link>
            </li>
            <li>
              <Link href="/oversikt" className="hover:underline">
                Oversikt
              </Link>
            </li>
            <li>
              <Link href="/om" className="hover:underline">
                Om Dykkepedia
              </Link>
            </li>
            <li>
              <Link href="/om#kilder" className="hover:underline">
                Datakilder og lisenser
              </Link>
            </li>
          </ul>
        </nav>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Data</p>
          <p className="mt-3 leading-6 text-muted-foreground">
            Kart © Kartverket og OpenStreetMap-bidragsytere. Vær og hav fra MET Norway, tidevann fra Kartverket, værhistorikk fra Open-Meteo. Kjøretider fra OSRM.
          </p>
        </div>
      </div>
    </footer>
  );
}
