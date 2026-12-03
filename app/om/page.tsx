import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CMAS_LEVELS, LEVEL_ORDER } from "@/lib/cmas";
import { formatNumber } from "@/lib/format";
import { MAX_WALK_DISTANCE } from "@/lib/geo";
import { TOWNS } from "@/lib/towns";
import { Footer } from "@/components/footer";
import { Callout, LevelBadge } from "@/components/ui";

export const metadata: Metadata = {
  title: "Om",
  description: "Nivåene, hva dybde betyr, hvordan kjøretid og forhold beregnes, datakildene og kontakt.",
};

const CONTACT_EMAIL = "fjernet@example.invalid";

const CC_BY = (
  <a href="https://creativecommons.org/licenses/by/4.0/deed.no" className="underline">
    CC BY 4.0
  </a>
);

const SOURCES: Array<{ name: string; href: string; use: string; licence: ReactNode }> = [
  { name: "MET Norway", href: "https://api.met.no/", use: "Værvarsel og havvarsel", licence: CC_BY },
  { name: "Kartverket", href: "https://www.kartverket.no/", use: "Tidevann, vannstand, kart og sjødybder", licence: CC_BY },
  { name: "Geonorge", href: "https://ws.geonorge.no/kommuneinfo/v1/", use: "Kommune og fylke", licence: CC_BY },
  { name: "Open-Meteo", href: "https://open-meteo.com/", use: "Vær siste sju døgn, sjøtemperatur siste 30 døgn", licence: CC_BY },
  {
    name: "OpenStreetMap",
    href: "https://www.openstreetmap.org/copyright",
    use: "Veinettet bak kjøretidene, OSM-kartlaget",
    licence: (
      <a href="https://opendatacommons.org/licenses/odbl/" className="underline">
        ODbL
      </a>
    ),
  },
  { name: "OSRM", href: "https://project-osrm.org/", use: "Kjøreruter", licence: "BSD-2" },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-tittel`} className="scroll-mt-20">
      <h2 id={`${id}-tittel`} className="font-display text-2xl font-bold tracking-tight text-ink">
        {title}
      </h2>
      <div className="mt-3 space-y-4 leading-7 text-foreground [&_a]:text-link">{children}</div>
    </section>
  );
}

function Definition({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-border py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6">
      <dt className="font-semibold text-ink">{term}</dt>
      <dd className="text-foreground">{children}</dd>
    </div>
  );
}

export default function AboutPage() {
  return (
    <>
      <main id="innhold" className="flex-1">
        <div className="mx-auto w-full max-w-3xl space-y-14 px-4 pb-16 pt-10 sm:px-6">
          <header>
            <h1 className="font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">Om Dykkepedia</h1>
            <p className="mt-4 text-lg leading-8 text-muted-foreground">
              En åpen wiki om dykkesteder, vrak, klubber og dykking i Norge. Alle kan rette og skrive: trykk <strong className="font-semibold text-ink">Rediger</strong> på en
              side. Hver versjon lagres, så en endring kan alltid tas tilbake under <strong className="font-semibold text-ink">Historikk</strong>.
            </p>
          </header>

          <Callout tone="danger" title="Ved dykkerulykke: ring 113" />

          <Section id="nivaer" title="Nivåer">
            <p>Hvert sted er merket med nivået dykket krever. Flere nivåer vises som et spenn, for eksempel <span className="whitespace-nowrap">★–★★</span>.</p>
            <ul className="divide-y divide-border border-y border-border">
              {LEVEL_ORDER.map((level) => {
                const info = CMAS_LEVELS[level];
                return (
                  <li key={level} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 py-4 sm:grid-cols-[4.5rem_12rem_minmax(0,1fr)]">
                    <span className="pt-0.5">
                      <LevelBadge level={level} />
                    </span>
                    <p>
                      <span className="font-semibold text-ink">{info.name}</span>
                      <span className="block text-sm text-muted-foreground">
                        {[info.cmas, info.depthLimit ? `til ${info.depthLimit} m` : null].filter(Boolean).join(" · ")}
                      </span>
                    </p>
                    {info.description ? <p className="col-start-2 mt-1 text-sm leading-6 sm:col-start-3 sm:mt-0">{info.description}</p> : null}
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section id="dybde" title="Dybde">
            <p>
              Dybde skrives som <strong className="font-semibold text-ink">grunnest–dypest</strong>, for eksempel «5–30 m». «30+ m» betyr 30 meter og dypere. Står det bare
              ett tall, er det uklart om det er grunnest eller dypest.
            </p>
          </Section>

          <Section id="beregninger" title="Beregnede tall">
            <p>
              Disse tallene er regnet ut, ikke skrevet inn. De er <strong className="font-semibold text-ink">anslag</strong>.
            </p>
            <dl>
              <Definition term="Kjøretid">
                Med bil fra sentrum av nærmeste av {TOWNS.length} byer og tettsteder, på OpenStreetMaps veinett. Uten trafikk og ferjer.
              </Definition>
              <Definition term="Kjøretid fra deg">Regnes ut når du ber om det. Posisjonen din rundes av til omtrent 1 km i nettleseren før den sendes.</Definition>
              <Definition term="Gange">
                Luftlinje fra posisjonen til nærmeste bilvei, pluss 30 %, i 3 km/t. Vises bare for dykk fra land under {formatNumber(MAX_WALK_DISTANCE / 1000)} km fra vei.
              </Definition>
              <Definition term="Forhold nå">Modellverdier for nærmeste beregningspunkt. Lokale forhold kan avvike.</Definition>
            </dl>
          </Section>

          <Section id="kilder" title="Data og lisenser">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[30rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Kilde
                    </th>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Brukes til
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      Lisens
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {SOURCES.map((source) => (
                    <tr key={source.name} className="border-b border-border/70 align-top last:border-0">
                      <td className="py-2.5 pr-3 font-semibold">
                        <a href={source.href} className="text-link underline">
                          {source.name}
                        </a>
                      </td>
                      <td className="py-2.5 pr-3">{source.use}</td>
                      <td className="py-2.5">{source.licence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="kontakt" title="Kontakt">
            <p>
              <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline">
                {CONTACT_EMAIL}
              </a>
            </p>
            <p className="text-sm text-muted-foreground">
              Feil på en side? Trykk <strong className="font-semibold text-ink">Rediger</strong> og rett den selv.
            </p>
          </Section>
        </div>
      </main>
      <Footer />
    </>
  );
}
