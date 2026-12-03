import { Phone } from "lucide-react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 text-sm sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="space-y-3">
          <p className="font-display text-base font-bold text-ink">Dykkepedia</p>
          <p className="inline-flex items-center gap-2 font-semibold text-danger-ink">
            <Phone className="size-4" aria-hidden />
            Dykkerulykke? Ring{" "}
            <a href="tel:113" className="underline">
              113
            </a>
          </p>
        </div>
        <nav aria-label="Bunnmeny">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 font-semibold">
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
                Om
              </Link>
            </li>
          </ul>
        </nav>
        <p className="max-w-xs leading-6 text-muted-foreground">
          Kart © Kartverket og OpenStreetMap. Vær og hav: MET Norway, Open-Meteo. Tidevann: Kartverket. <Link href="/om#kilder" className="underline">Lisenser</Link>
        </p>
      </div>
    </footer>
  );
}
