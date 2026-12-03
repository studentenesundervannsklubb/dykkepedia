import type { Metadata } from "next";
import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { CMAS_LEVELS, LEVEL_ORDER } from "@/lib/cmas";
import { MAX_WALK_DISTANCE } from "@/lib/geo";
import { TOWNS } from "@/lib/towns";
import { Footer } from "@/components/footer";
import { Callout, LevelBadge } from "@/components/ui";

export const metadata: Metadata = {
  title: "Om",
  description: "Om Dykkepedia: hvor innholdet kommer fra, hva sertifiseringsnivåene betyr, hvordan kjøretid og forhold beregnes, og datakildene.",
};

const SECTIONS = [
  { id: "om", label: "Om Dykkepedia" },
  { id: "sertifisering", label: "Sertifisering" },
  { id: "beregninger", label: "Slik regner vi" },
  { id: "kilder", label: "Datakilder og lisenser" },
  { id: "sikkerhet", label: "Sikkerhet" },
  { id: "kontakt", label: "Kontakt" },
];

const SOURCES: Array<{ name: string; href: string; use: string; licence: ReactNode }> = [
  { name: "Dykkepedia", href: "https://dykkepedia.com/wiki/Forside", use: "Beskrivelser, posisjoner, nivå, bilder og artikler", licence: "Bidragsyterne i Dykkepedia-wikien" },
  {
    name: "MET Norway",
    href: "https://api.met.no/",
    use: "Værvarsel (Locationforecast) og havvarsel (Oceanforecast)",
    licence: (
      <a href="https://creativecommons.org/licenses/by/4.0/deed.no" className="underline">
        CC BY 4.0
      </a>
    ),
  },
  {
    name: "Kartverket",
    href: "https://www.kartverket.no/til-sjos/se-havniva",
    use: "Tidevann og målt vannstand, topografiske kart og sjøkart",
    licence: (
      <a href="https://creativecommons.org/licenses/by/4.0/deed.no" className="underline">
        CC BY 4.0
      </a>
    ),
  },
  {
    name: "Geonorge",
    href: "https://ws.geonorge.no/kommuneinfo/v1/",
    use: "Kommune og fylke for hver posisjon",
    licence: (
      <a href="https://creativecommons.org/licenses/by/4.0/deed.no" className="underline">
        CC BY 4.0
      </a>
    ),
  },
  {
    name: "Open-Meteo",
    href: "https://open-meteo.com/",
    use: "Vær siste sju døgn og sjøtemperatur siste 30 døgn",
    licence: (
      <a href="https://creativecommons.org/licenses/by/4.0/deed.no" className="underline">
        CC BY 4.0
      </a>
    ),
  },
  {
    name: "OpenStreetMap",
    href: "https://www.openstreetmap.org/copyright",
    use: "Veinettet bak kjøretidene, og OSM-kartlaget",
    licence: (
      <a href="https://opendatacommons.org/licenses/odbl/" className="underline">
        ODbL
      </a>
    ),
  },
  { name: "OSRM", href: "https://project-osrm.org/", use: "Beregning av kjøreruter", licence: "Åpen kildekode (BSD-2)" },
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

export default function AboutPage() {
  return (
    <>
      <main id="innhold" className="flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6">
          <header className="max-w-3xl">
            <h1 className="font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">Om Dykkepedia</h1>
            <p className="mt-3 text-lg leading-8 text-muted-foreground">
              En dykkeguide for Norge: finn et sted å dykke, se hvordan forholdene er nå, og les deg opp før du hopper i.
            </p>
          </header>

          <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_220px]">
            <div className="min-w-0 max-w-3xl space-y-14">
              <Section id="om" title="Hva dette er">
                <p>
                  Innholdet kommer fra <a href="https://dykkepedia.com/wiki/Forside">Dykkepedia</a>, wikien der norske dykkere i mange år har skrevet om dykkesteder, vrak, klubber,
                  butikker og dykketeori. Vi har hentet ut faktaene fra sidene (nivå, dybde, adkomst, posisjon og skipsdata) slik at de kan sorteres og filtreres, og lagt til
                  kjøretider og levende vær-, sjø- og tidevannsdata.
                </p>
                <p>
                  Hver side viser når den sist ble endret i arkivet og lenker til originalen. Mye er skrevet for mange år siden: sjekk alltid lokale regler, adkomst og forhold
                  selv.
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    <Link href="/">Kart</Link> viser alle steder med posisjon. Filtrene følger med i adressen, så du kan dele et filtrert kart.
                  </li>
                  <li>
                    <Link href="/oversikt">Oversikt</Link> lister alt etter fylke, navn eller avstand, og samler artiklene etter tema.
                  </li>
                </ul>
              </Section>

              <Section id="sertifisering" title="Sertifisering og nivåer">
                <p>
                  Dykkepedia merket stedene med «Nivå 1», «Nivå 2» og så videre. Arkivets egne kategorisider definerer nivåene ut fra CMAS-utdanningen, som Norges
                  Dykkeforbund (NDF) følger, og vi viser dem med CMAS-stjerner. Nivået gjelder den letteste delen av dykket. Steder som spenner over flere nivåer, vises som
                  et spenn, for eksempel ★–★★.
                </p>
                <div className="overflow-x-auto rounded-xl border border-border bg-card">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-muted-foreground">
                        <th scope="col" className="px-4 py-2 font-medium">
                          Merke
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Nivå
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Maks dybde
                        </th>
                        <th scope="col" className="px-4 py-2 font-medium">
                          Hva det betyr
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {LEVEL_ORDER.map((level) => {
                        const info = CMAS_LEVELS[level];
                        return (
                          <tr key={level} className="border-b border-border/70 align-top last:border-0">
                            <td className="px-4 py-3">
                              <LevelBadge level={level} />
                            </td>
                            <th scope="row" className="px-3 py-3 text-left font-semibold text-ink">
                              {info.name}
                              <span className="block text-xs font-normal text-muted-foreground">Dykkepedia: {info.wikiLabel}</span>
                            </th>
                            <td className="whitespace-nowrap px-3 py-3 tabular">{info.depthLimit !== null ? `${info.depthLimit} m` : "–"}</td>
                            <td className="px-4 py-3 leading-6">
                              {info.description}
                              {info.equivalents ? <span className="block text-xs text-muted-foreground">Tilsvarer omtrent {info.equivalents}.</span> : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="text-sm text-muted-foreground">
                  Grunnkurset heter hos NDF «CMAS P1». Når den grunneste delen av et sted er dypere enn nivået det er merket med, viser vi et varsel på siden.
                  «Mitt sertifikat»-filteret viser steder der den letteste delen passer ditt nivå. Steder uten oppgitt nivå skjules da.
                </p>
              </Section>

              <Section id="beregninger" title="Slik regner vi">
                <dl className="space-y-4">
                  <div>
                    <dt className="font-semibold text-ink">Dybde</dt>
                    <dd>
                      Fra sidens faktaboks. For vrak er «Dybde på vraket» hvor dypt vraket ligger. Skipets dypgående står under «Om skipet», og ble merket «Dybde» på
                      den gamle siden.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-ink">Adkomst</dt>
                    <dd>Tolket fra teksten i faktaboksen («bil og båt», «trenger båt» osv.). Den opprinnelige teksten står under verdien når den sier noe mer.</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-ink">Kjøretid</dt>
                    <dd>
                      Med bil fra sentrum av nærmeste av {TOWNS.length} byer og tettsteder, beregnet med OSRM på OpenStreetMaps veinett. Uten trafikk, ferjeventetid eller
                      bompenger, så regn med at det tar noe lenger tid. «Kjøretid fra min posisjon» regner ut ruten fra deg når du ber om det. Posisjonen rundes av til
                      omtrent 1 km i nettleseren, så den nøyaktige posisjonen din forlater aldri enheten.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-ink">Gange</dt>
                    <dd>
                      Et anslag for dykk fra land: avstanden i luftlinje fra nærmeste bilvei til posisjonen, ganget med 1,3 for svinger i stien, i 3 km/t med utstyr.
                      Vises bare når veien er nærmere enn {MAX_WALK_DISTANCE / 1000} km. Posisjonen på et sted er ofte selve dykkepunktet ute i vannet, så tallet er et
                      utgangspunkt og ingen fasit.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-ink">Forhold</dt>
                    <dd>
                      Vær og sjø er modellverdier for nærmeste beregningspunkt, ikke målinger på stedet. Tidevannet gjelder posisjonen og er beregnet fra nærmeste
                      målestasjon. Nivået er i centimeter over sjøkartnull. Etter mye nedbør viser vi et varsel om avrenning, fordi ferskvann ofte gir dårligere sikt nær
                      land.
                    </dd>
                  </div>
                </dl>
              </Section>

              <Section id="kilder" title="Datakilder og lisenser">
                <div className="overflow-x-auto rounded-xl border border-border bg-card">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-muted-foreground">
                        <th scope="col" className="px-4 py-2 font-medium">
                          Kilde
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Brukes til
                        </th>
                        <th scope="col" className="px-4 py-2 font-medium">
                          Lisens
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {SOURCES.map((source) => (
                        <tr key={source.name} className="border-b border-border/70 align-top last:border-0">
                          <th scope="row" className="px-4 py-2.5 text-left font-semibold">
                            <a href={source.href} className="underline">
                              {source.name}
                            </a>
                          </th>
                          <td className="px-3 py-2.5 leading-6">{source.use}</td>
                          <td className="whitespace-nowrap px-4 py-2.5">{source.licence}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-sm text-muted-foreground">Sjøkartet i kartet er ikke beregnet for navigasjon.</p>
              </Section>

              <Section id="sikkerhet" title="Sikkerhet">
                <Callout tone="danger" title="Ved dykkerulykke: ring 113">
                  Si at det gjelder en dykkerulykke og hvor dere er. Gi oksygen hvis du har det og kan bruke det.
                </Callout>
                <p>
                  Alt her er veiledende. Dykk innenfor din egen sertifisering og erfaring, planlegg dykket med makker, og sjekk vær, strøm og båttrafikk på stedet. Noen
                  vrak er fredet eller ligger i områder med dykkeforbud. Sjekk gjeldende regler før du dykker.
                </p>
              </Section>

              <Section id="kontakt" title="Kontakt">
                <p>Spørsmål om dykking i Norge, utdanning og sertifisering kan rettes til Norges Dykkeforbund.</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-border bg-card p-4">
                    <p className="font-semibold text-ink">Norges Dykkeforbund</p>
                    <ul className="mt-2 space-y-1.5 text-sm">
                      <li className="flex items-center gap-2">
                        <Phone className="size-4 text-muted-foreground" aria-hidden />
                        <a href="tel:+4721029000">(+47) 21 02 90 00</a>
                      </li>
                      <li className="flex items-center gap-2">
                        <Mail className="size-4 text-muted-foreground" aria-hidden />
                        <a href="mailto:dykking@nif.idrett.no">dykking@nif.idrett.no</a>
                      </li>
                    </ul>
                  </div>
                </div>
              </Section>
            </div>

            <nav aria-label="På denne siden" className="hidden lg:block">
              <div className="sticky top-20">
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">På denne siden</p>
                <ol className="mt-2 space-y-1.5 text-sm">
                  {SECTIONS.map((section) => (
                    <li key={section.id}>
                      <a href={`#${section.id}`} className="text-muted-foreground hover:text-foreground hover:underline">
                        {section.label}
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            </nav>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
