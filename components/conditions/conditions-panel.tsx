"use client";

import { ArrowDown, ArrowUp, ChevronDown, RefreshCw } from "lucide-react";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import type { Conditions, ForecastHour, HistoryDay, OceanHour, Tide } from "@/lib/conditions";
import { compassPoint } from "@/lib/geo";
import { formatNumber } from "@/lib/format";
import { weatherSymbol } from "@/lib/weather-symbols";
import { cn } from "@/lib/utils";
import { LineChart, type Annotation } from "@/components/conditions/line-chart";

const TZ = "Europe/Oslo";
const PREDICTED = "#0089a8";
const OBSERVED = "#e0692b";

const timeFormat = new Intl.DateTimeFormat("nb-NO", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const dayFormat = new Intl.DateTimeFormat("nb-NO", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
const weekdayFormat = new Intl.DateTimeFormat("nb-NO", { weekday: "short", timeZone: TZ });
const dayKey = new Intl.DateTimeFormat("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TZ });

const fmtTime = (iso: string | number) => timeFormat.format(new Date(iso));
const fmtDay = (iso: string | number) => dayFormat.format(new Date(iso));
const fmt = (value: number | null | undefined, digits = 1) => (value === null || value === undefined ? "–" : formatNumber(value, digits));

type State = { status: "loading" } | { status: "error" } | { status: "ready"; data: Conditions };

export function ConditionsPanel({ slug, coastal }: { slug: string; coastal: boolean }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/conditions/${encodeURIComponent(slug)}`)
      .then((response) => (response.ok ? (response.json() as Promise<Conditions>) : Promise.reject(new Error(String(response.status)))))
      .then((data) => !cancelled && setState({ status: "ready", data }))
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, [slug, attempt]);

  if (state.status === "loading") return <ConditionsSkeleton />;
  if (state.status === "error") {
    return (
      <div className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
        Klarte ikke å hente forhold akkurat nå.{" "}
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="inline-flex items-center gap-1 font-semibold text-link underline">
          <RefreshCw className="size-3.5" aria-hidden /> Prøv igjen
        </button>
      </div>
    );
  }

  const { data } = state;
  const totalRain = data.history?.reduce((sum, day) => sum + (day.precip ?? 0), 0) ?? 0;
  const seaChange = data.seaTemp && data.seaTemp.length > 1 ? data.seaTemp[data.seaTemp.length - 1].mean - data.seaTemp[0].mean : null;
  return (
    <div className="space-y-5">
      <NowTiles data={data} coastal={coastal} />
      <RunoffNote history={data.history} />
      <div className="divide-y divide-border border-y border-border">
        {data.tide ? (
          <Fold title="Tidevann" open>
            <TideSection tide={data.tide} />
          </Fold>
        ) : null}
        {data.forecast ? (
          <Fold title="Varsel neste to døgn">
            <ForecastTable forecast={data.forecast} ocean={data.ocean} />
          </Fold>
        ) : null}
        {data.history ? (
          <Fold title="Siste sju døgn" meta={`${fmt(totalRain, 0)} mm nedbør`}>
            <HistorySection days={data.history} />
          </Fold>
        ) : null}
        {data.seaTemp ? (
          <Fold title="Sjøtemperatur siste 30 døgn" meta={seaChange === null ? undefined : `${seaChange >= 0 ? "+" : "−"}${fmt(Math.abs(seaChange))} °C`}>
            <SeaTempSection days={data.seaTemp} />
          </Fold>
        ) : null}
      </div>
      {!data.tide && coastal && data.notes.tide ? <Note>{data.notes.tide}</Note> : null}
      {data.forecast ? null : <Note>Værvarsel: {data.notes.forecast ?? "ikke tilgjengelig."}</Note>}
      <p className="text-xs leading-5 text-muted-foreground">
        Kilder: værvarsel og havvarsel fra{" "}
        <a href="https://api.met.no/" className="underline">
          MET Norway
        </a>
        , tidevann fra{" "}
        <a href="https://www.kartverket.no/til-sjos/se-havniva" className="underline">
          Kartverket
        </a>
        , siste døgn fra{" "}
        <a href="https://open-meteo.com/" className="underline">
          Open-Meteo
        </a>{" "}
        (CC BY 4.0). Modellverdier for nærmeste beregningspunkt – lokale forhold kan avvike. Hentet {fmtTime(data.generatedAt)}.
      </p>
    </div>
  );
}

/** One part of the conditions that opens in place. Native, so it works before the page's scripts load. */
function Fold({ title, meta, open = false, children }: { title: string; meta?: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group">
      <summary className="flex cursor-pointer list-none items-center gap-2 py-3 [&::-webkit-details-marker]:hidden">
        <h3 className="flex-1 text-sm font-semibold text-ink">{title}</h3>
        {meta ? <span className="text-xs text-muted-foreground tabular">{meta}</span> : null}
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">{children}</p>;
}

function ConditionsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Henter forhold">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-[84px] animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-48 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

/* Now ------------------------------------------------------------------------ */

function Tile({ label, value, detail, children }: { label: string; value: ReactNode; detail?: ReactNode; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-xl font-semibold text-ink">{value}</p>
      {detail ? <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p> : null}
      {children}
    </div>
  );
}

function Direction({ degrees, kind }: { degrees: number; kind: "from" | "to" }) {
  // Wind is reported as where it comes from; the arrow shows where it blows.
  const rotation = kind === "from" ? degrees : degrees + 180;
  return <ArrowDown className="size-4 shrink-0 text-muted-foreground" style={{ transform: `rotate(${rotation}deg)` }} aria-hidden />;
}

function NowTiles({ data, coastal }: { data: Conditions; coastal: boolean }) {
  const weather = data.forecast?.[0];
  const ocean = data.ocean?.[0];
  const now = Date.now();
  const nextTide = data.tide?.extremes.find((extreme) => Date.parse(extreme.time) > now);
  const symbol = weatherSymbol(weather?.symbol ?? null);
  const Icon = symbol?.icon;

  return (
    <section aria-label="Akkurat nå">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
        {coastal ? (
          <Tile label="Sjøtemperatur" value={ocean?.seaTemp != null ? `${fmt(ocean.seaTemp)} °C` : "–"} detail={ocean ? "i overflaten" : data.notes.ocean} />
        ) : null}
        <Tile
          label="Vær"
          value={
            <>
              {Icon ? <Icon className="size-5 text-muted-foreground" aria-hidden /> : null}
              {weather?.airTemp != null ? `${fmt(weather.airTemp)} °C` : "–"}
            </>
          }
          detail={symbol?.label}
        />
        <Tile
          label="Vind"
          value={
            <>
              {weather?.windFrom != null ? <Direction degrees={weather.windFrom} kind="from" /> : null}
              {weather?.windSpeed != null ? `${fmt(weather.windSpeed)} m/s` : "–"}
            </>
          }
          detail={[weather?.windFrom != null ? `fra ${compassPoint(weather.windFrom)}` : null, weather?.windGust != null ? `kast ${fmt(weather.windGust)}` : null].filter(Boolean).join(", ")}
        />
        {coastal ? <Tile label="Bølger" value={ocean?.waveHeight != null ? `${fmt(ocean.waveHeight)} m` : "–"} detail={ocean?.waveFrom != null ? `fra ${compassPoint(ocean.waveFrom)}` : undefined} /> : null}
        {coastal ? (
          <Tile
            label="Strøm"
            value={
              <>
                {ocean?.currentTo != null ? <Direction degrees={ocean.currentTo} kind="to" /> : null}
                {ocean?.currentSpeed != null ? `${fmt(ocean.currentSpeed)} m/s` : "–"}
              </>
            }
            detail={ocean?.currentTo != null ? `mot ${compassPoint(ocean.currentTo)}` : undefined}
          />
        ) : null}
        {coastal ? (
          <Tile
            label={nextTide ? (nextTide.type === "high" ? "Neste høyvann" : "Neste lavvann") : "Tidevann"}
            value={
              nextTide ? (
                <>
                  {nextTide.type === "high" ? <ArrowUp className="size-4 text-muted-foreground" aria-hidden /> : <ArrowDown className="size-4 text-muted-foreground" aria-hidden />}
                  {fmtTime(nextTide.time)}
                </>
              ) : (
                "–"
              )
            }
            detail={nextTide ? `${fmt(nextTide.level, 0)} cm over sjøkartnull` : undefined}
          />
        ) : null}
      </div>
    </section>
  );
}

/** Heavy recent rain brings fresh, murky runoff near rivers and streams. */
function RunoffNote({ history }: { history: HistoryDay[] | null }) {
  if (!history || history.length < 3) return null;
  const lastThree = history.slice(-3).reduce((sum, day) => sum + (day.precip ?? 0), 0);
  if (lastThree < 30) return null;
  return (
    <p className="text-sm leading-6">
      <strong className="font-semibold text-ink tabular">{fmt(lastThree, 0)} mm</strong> nedbør siste tre døgn.
    </p>
  );
}

/* Tide ------------------------------------------------------------------------ */

function TideSection({ tide }: { tide: Tide }) {
  const now = Date.now();
  const toPoints = (key: "predicted" | "observed") => tide.series.map((point) => ({ t: Date.parse(point.time), v: point[key] }));
  const hasObserved = tide.series.some((point) => point.observed !== null);
  const series = [
    { key: "predicted", label: "Beregnet tidevann", color: PREDICTED, points: toPoints("predicted") },
    ...(hasObserved ? [{ key: "observed", label: "Målt vannstand", color: OBSERVED, points: toPoints("observed") }] : []),
  ];
  const start = Date.parse(tide.series[0]?.time ?? "");
  const end = Date.parse(tide.series[tide.series.length - 1]?.time ?? "");
  const xTicks: Array<{ t: number; label: string }> = [];
  for (let t = start; t <= end; t += 3600 * 1000) {
    const date = new Date(t);
    const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TZ }).format(date));
    if (hour === 0) xTicks.push({ t, label: weekdayFormat.format(date) });
    else if (hour === 12) xTicks.push({ t, label: "12" });
  }
  // Label only the next high and the next low.
  const upcoming = tide.extremes.filter((extreme) => Date.parse(extreme.time) > now);
  const annotations: Annotation[] = ["high", "low"].flatMap((type) => {
    const extreme = upcoming.find((candidate) => candidate.type === type);
    return extreme ? [{ t: Date.parse(extreme.time), v: extreme.level, label: fmtTime(extreme.time), placement: "right" } as Annotation] : [];
  });
  // Today and the next two days; ISO dates compare as strings.
  const today = dayKey.format(new Date(now));
  const byDay = new Map<string, typeof tide.extremes>();
  for (const extreme of tide.extremes) {
    const key = dayKey.format(new Date(extreme.time));
    if (key < today) continue;
    byDay.set(key, [...(byDay.get(key) ?? []), extreme]);
  }

  return (
    <div>
      <p className="mb-2 text-xs text-muted-foreground">Målestasjon: {tide.station} · cm over sjøkartnull</p>
      <LineChart
        series={series}
        unit="cm"
        height={190}
        summary={`Tidevann ved ${tide.station} fra i går til i overmorgen.`}
        xTicks={xTicks}
        formatTime={(t) => `${fmtDay(t)} ${fmtTime(t)}`}
        formatValue={(v) => formatNumber(v, 0)}
        now={now}
        annotations={annotations}
      />
      <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
        {[...byDay.entries()].slice(0, 3).map(([key, extremes]) => (
          <table key={key} className="w-full self-start text-sm">
            <caption className="pb-1 text-left text-xs font-semibold text-muted-foreground first-letter:uppercase">{fmtDay(extremes[0].time)}</caption>
            <tbody>
              {extremes.map((extreme) => (
                <tr key={extreme.time} className={cn(Date.parse(extreme.time) < now && "text-muted-foreground")}>
                  <th scope="row" className="py-0.5 pr-2 text-left font-normal">
                    {extreme.type === "high" ? "Høyvann" : "Lavvann"}
                  </th>
                  <td className="py-0.5 pr-2 font-semibold tabular">{fmtTime(extreme.time)}</td>
                  <td className="py-0.5 text-right text-muted-foreground tabular">{fmt(extreme.level, 0)} cm</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </div>
  );
}

/* Forecast --------------------------------------------------------------------- */

function ForecastTable({ forecast, ocean }: { forecast: ForecastHour[]; ocean: OceanHour[] | null }) {
  const oceanByTime = new Map((ocean ?? []).map((hour) => [hour.time, hour]));
  // Every third hour for the next two days.
  const rows = forecast.filter((hour) => new Date(hour.time).getUTCHours() % 3 === 0).slice(0, 17);
  let lastDay = "";

  return (
    <section aria-label="Varsel neste to døgn">
      <div className="scroll-x rounded-xl border border-border bg-card" tabIndex={0}>
        <table className="w-full min-w-[300px] text-sm lg:text-xs">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th scope="col" className="px-3 py-2 lg:px-2 font-medium">
                Tid
              </th>
              <th scope="col" className="px-2 py-2 lg:px-1 font-medium">
                Vær
              </th>
              <th scope="col" className="px-2 py-2 lg:px-1 text-right font-medium">
                Luft
              </th>
              <th scope="col" className="px-2 py-2 lg:px-1 font-medium">
                Vind (kast)
              </th>
              <th scope="col" className="px-2 py-2 lg:px-1 text-right font-medium">
                Nedbør
              </th>
              {ocean ? (
                <>
                  <th scope="col" className="px-2 py-2 lg:px-1 text-right font-medium">
                    Bølger
                  </th>
                  <th scope="col" className="px-3 py-2 lg:px-2 text-right font-medium">
                    Sjø
                  </th>
                </>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((hour) => {
              const day = dayKey.format(new Date(hour.time));
              const newDay = day !== lastDay;
              lastDay = day;
              const sea = oceanByTime.get(hour.time);
              const symbol = weatherSymbol(hour.symbol);
              const Icon = symbol?.icon;
              return (
                <Fragment key={hour.time}>
                  {newDay ? (
                    <tr className="border-b border-border/60 bg-muted/50">
                      <th scope="colgroup" colSpan={ocean ? 7 : 5} className="px-3 py-1 text-left text-xs font-semibold text-muted-foreground first-letter:uppercase lg:px-2">
                        {fmtDay(hour.time)}
                      </th>
                    </tr>
                  ) : null}
                  <tr className="border-b border-border/60 last:border-0">
                    <th scope="row" className="whitespace-nowrap px-3 py-1.5 text-left font-normal tabular lg:px-2">
                      {fmtTime(hour.time)}
                    </th>
                    <td className="px-2 py-1.5 lg:px-1">{Icon ? <Icon className="size-4 text-muted-foreground" aria-label={symbol?.label} /> : null}</td>
                    <td className="px-2 py-1.5 lg:px-1 text-right tabular">{fmt(hour.airTemp)}°</td>
                    <td className="whitespace-nowrap px-2 py-1.5 lg:px-1 tabular">
                      <span className="inline-flex items-center gap-1">
                        {hour.windFrom !== null ? <Direction degrees={hour.windFrom} kind="from" /> : null}
                        {fmt(hour.windSpeed)}
                        {hour.windGust !== null ? <span className="text-muted-foreground">({fmt(hour.windGust)})</span> : null}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 lg:px-1 text-right tabular">{hour.precip ? `${fmt(hour.precip)} mm` : <span className="text-muted-foreground">–</span>}</td>
                    {ocean ? (
                      <>
                        <td className="px-2 py-1.5 lg:px-1 text-right tabular">{sea?.waveHeight != null ? `${fmt(sea.waveHeight)} m` : "–"}</td>
                        <td className="px-3 py-1.5 lg:px-2 text-right tabular">{sea?.seaTemp != null ? `${fmt(sea.seaTemp)}°` : "–"}</td>
                      </>
                    ) : null}
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* History ---------------------------------------------------------------------- */

function InlineBar({ value, max }: { value: number | null; max: number }) {
  const width = value && max > 0 ? Math.max(2, (value / max) * 100) : 0;
  return (
    <span className="block h-2 w-full rounded-full bg-muted" aria-hidden>
      {width > 0 ? <span className="block h-2 rounded-full" style={{ width: `${width}%`, background: PREDICTED }} /> : null}
    </span>
  );
}

function HistorySection({ days }: { days: HistoryDay[] }) {
  const maxPrecip = Math.max(10, ...days.map((day) => day.precip ?? 0));
  const maxWind = Math.max(10, ...days.map((day) => day.windMax ?? 0));
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs text-muted-foreground">
          <th scope="col" className="pb-1.5 font-medium">
            Dag
          </th>
          <th scope="col" className="pb-1.5 font-medium" colSpan={2}>
            Nedbør
          </th>
          <th scope="col" className="pb-1.5 font-medium" colSpan={2}>
            Maks vind
          </th>
        </tr>
      </thead>
      <tbody>
        {days.map((day) => (
          <tr key={day.date}>
            <th scope="row" className="whitespace-nowrap py-1 pr-3 text-left font-normal first-letter:uppercase">
              {weekdayFormat.format(new Date(`${day.date}T12:00:00Z`))} {Number(day.date.slice(8))}.
            </th>
            <td className="w-1/4 py-1 pr-2">
              <InlineBar value={day.precip} max={maxPrecip} />
            </td>
            <td className="whitespace-nowrap py-1 pr-4 text-right tabular">{fmt(day.precip)} mm</td>
            <td className="w-1/4 py-1 pr-2">
              <InlineBar value={day.windMax} max={maxWind} />
            </td>
            <td className="whitespace-nowrap py-1 text-right tabular">
              <span className="inline-flex items-center gap-1">
                {day.windFrom !== null ? <Direction degrees={day.windFrom} kind="from" /> : null}
                {fmt(day.windMax)} m/s
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SeaTempSection({ days }: { days: Array<{ date: string; mean: number }> }) {
  const points = days.map((day) => ({ t: Date.parse(`${day.date}T12:00:00Z`), v: day.mean }));
  const last = points[points.length - 1];
  const first = points[0];
  const ticks = points.filter((_, index) => index % 7 === 0).map((point) => ({ t: point.t, label: new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "short", timeZone: TZ }).format(point.t) }));
  return (
    <LineChart
      series={[{ key: "sst", label: "Sjøtemperatur", color: PREDICTED, points }]}
      unit="°C"
      height={160}
      summary={`Sjøtemperatur i overflaten siste 30 døgn, fra ${fmt(first.v)} til ${fmt(last.v)} grader.`}
      xTicks={ticks}
      formatTime={(t) => fmtDay(t)}
      formatValue={(v) => formatNumber(v, 1)}
      annotations={[{ t: last.t, v: last.v!, label: `${fmt(last.v)}°`, placement: "above" }]}
    />
  );
}
