/**
 * Live and recent conditions for a dive site, combined from free public APIs:
 *
 *   MET Norway Locationforecast 2.0  – weather forecast (CC BY 4.0)
 *   MET Norway Oceanforecast 2.0     – sea temperature, waves, current (CC BY 4.0)
 *   Kartverket tidevann-API          – tide predictions and observations (CC BY 4.0)
 *   Open-Meteo forecast + marine     – the last days' weather and sea temperature (CC BY 4.0)
 *
 * Each source is fetched independently; one failing never hides the others.
 * MET requires an identifying User-Agent: set MET_USER_AGENT in production,
 * e.g. "dykkepedia/1.0 kontakt@example.no".
 */

export type ForecastHour = {
  time: string;
  airTemp: number | null;
  windSpeed: number | null;
  windGust: number | null;
  windFrom: number | null;
  precip: number | null;
  symbol: string | null;
};

export type OceanHour = {
  time: string;
  seaTemp: number | null;
  waveHeight: number | null;
  waveFrom: number | null;
  currentSpeed: number | null;
  currentTo: number | null;
};

export type TideExtreme = { time: string; level: number; type: "high" | "low" };
export type TidePoint = { time: string; predicted: number | null; observed: number | null };
export type Tide = { station: string; extremes: TideExtreme[]; series: TidePoint[] };

export type HistoryDay = {
  date: string;
  precip: number | null;
  windMax: number | null;
  gustMax: number | null;
  windFrom: number | null;
  tempMax: number | null;
  tempMin: number | null;
};
export type SeaTempDay = { date: string; mean: number };

export type Conditions = {
  generatedAt: string;
  forecast: ForecastHour[] | null;
  ocean: OceanHour[] | null;
  tide: Tide | null;
  history: HistoryDay[] | null;
  seaTemp: SeaTempDay[] | null;
  /** Parts deliberately skipped or unavailable, with a reader-facing reason. */
  notes: Partial<Record<"forecast" | "ocean" | "tide" | "history" | "seaTemp", string>>;
};

export type ConditionsOptions = { freshwater?: boolean; abroad?: boolean };

const MET_UA = process.env.MET_USER_AGENT ?? "dykkepedia/1.0";

/*
 * How long each source is reused before it is fetched again (Next's data
 * cache, shared by every visitor). Tide predictions and past weather do not
 * change; forecasts are renewed about hourly, observed water level as it comes.
 */
const HOUR = 3600;
const DAY = 24 * HOUR;
const TIMEZONE = "Europe/Oslo";

async function fetchJson<T>(url: string, revalidate: number, headers: Record<string, string> = {}): Promise<T> {
  const response = await fetch(url, {
    headers: { accept: "application/json", ...headers },
    next: { revalidate },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}

async function fetchText(url: string, revalidate: number): Promise<string> {
  const response = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const coord = (value: number) => value.toFixed(4);

/* MET Locationforecast ---------------------------------------------------- */

type MetTimeseries<T> = { properties: { timeseries: Array<{ time: string; data: T }> } };
type MetWeatherData = {
  instant: { details: Record<string, number> };
  next_1_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number } };
  next_6_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number } };
};

export async function fetchForecast(lat: number, lon: number): Promise<ForecastHour[]> {
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${coord(lat)}&lon=${coord(lon)}`;
  const data = await fetchJson<MetTimeseries<MetWeatherData>>(url, HOUR, { "user-agent": MET_UA });
  const horizon = Date.now() + 72 * 3600 * 1000;
  return data.properties.timeseries
    .filter((entry) => Date.parse(entry.time) <= horizon && Date.parse(entry.time) >= Date.now() - 3600 * 1000)
    .map((entry) => {
      const details = entry.data.instant.details;
      const next = entry.data.next_1_hours ?? entry.data.next_6_hours;
      return {
        time: entry.time,
        airTemp: num(details.air_temperature),
        windSpeed: num(details.wind_speed),
        windGust: num(details.wind_speed_of_gust),
        windFrom: num(details.wind_from_direction),
        precip: num(next?.details?.precipitation_amount),
        symbol: next?.summary?.symbol_code ?? null,
      };
    });
}

/* MET Oceanforecast -------------------------------------------------------- */

export async function fetchOcean(lat: number, lon: number): Promise<OceanHour[]> {
  const url = `https://api.met.no/weatherapi/oceanforecast/2.0/complete?lat=${coord(lat)}&lon=${coord(lon)}`;
  const data = await fetchJson<MetTimeseries<{ instant: { details: Record<string, number> } }>>(url, 3 * HOUR, { "user-agent": MET_UA });
  const horizon = Date.now() + 72 * 3600 * 1000;
  return data.properties.timeseries
    .filter((entry) => Date.parse(entry.time) <= horizon && Date.parse(entry.time) >= Date.now() - 3600 * 1000)
    .map((entry) => {
      const details = entry.data.instant.details;
      return {
        time: entry.time,
        seaTemp: num(details.sea_water_temperature),
        waveHeight: num(details.sea_surface_wave_height),
        waveFrom: num(details.sea_surface_wave_from_direction),
        currentSpeed: num(details.sea_water_speed),
        currentTo: num(details.sea_water_to_direction),
      };
    });
}

/* Kartverket tide ----------------------------------------------------------- */

/** "YYYY-MM-DD" for a date in Norwegian time. */
export function osloDate(date: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function addDays(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function parseTideXml(xml: string): { station: string | null; nodata: string | null; sets: Record<string, Array<{ time: string; value: number; flag: string | null }>> } {
  const nodata = xml.match(/<nodata\s+info="([^"]*)"/)?.[1] ?? null;
  const station = xml.match(/<location\s+name="([^"]*)"/)?.[1] ?? null;
  const sets: Record<string, Array<{ time: string; value: number; flag: string | null }>> = {};
  for (const block of xml.matchAll(/<data\s+type="([^"]+)"[^>]*>([\s\S]*?)<\/data>/g)) {
    sets[block[1]] = [...block[2].matchAll(/<waterlevel\s+([^>]*?)\/>/g)].flatMap((level) => {
      const attrs = level[1];
      const value = Number(attrs.match(/value="([^"]+)"/)?.[1]);
      const time = attrs.match(/time="([^"]+)"/)?.[1];
      if (!time || !Number.isFinite(value)) return [];
      return [{ time, value, flag: attrs.match(/flag="([^"]+)"/)?.[1] ?? null }];
    });
  }
  return { station, nodata: nodata ? nodata.replaceAll("&apos;", "'") : null, sets };
}

export async function fetchTide(lat: number, lon: number): Promise<Tide | { unavailable: string }> {
  const today = osloDate(new Date());
  const base = `https://vannstand.kartverket.no/tideapi.php?tide_request=locationdata&lat=${coord(lat)}&lon=${coord(lon)}&refcode=CD&lang=nb&dst=1`;
  const window = `&fromtime=${addDays(today, -1)}T00:00&totime=${addDays(today, 3)}T00:00`;
  const [extremesXml, seriesXml] = await Promise.all([
    fetchText(`${base}&datatype=TAB&interval=10${window}`, DAY),
    fetchText(`${base}&datatype=ALL&interval=30&fromtime=${addDays(today, -1)}T00:00&totime=${addDays(today, 2)}T00:00`, HOUR),
  ]);
  const extremes = parseTideXml(extremesXml);
  if (extremes.nodata) return { unavailable: "Ingen tidevannsdata for dette stedet (for langt fra kysten)." };
  const series = parseTideXml(seriesXml);
  const byTime = new Map<string, TidePoint>();
  for (const point of series.sets.prediction ?? []) byTime.set(point.time, { time: point.time, predicted: point.value, observed: null });
  for (const point of series.sets.observation ?? []) {
    const existing = byTime.get(point.time);
    if (existing) existing.observed = point.value;
    else byTime.set(point.time, { time: point.time, predicted: null, observed: point.value });
  }
  return {
    station: extremes.station ?? series.station ?? "",
    extremes: (extremes.sets.prediction ?? [])
      .filter((point) => point.flag === "high" || point.flag === "low")
      .map((point) => ({ time: point.time, level: point.value, type: point.flag as "high" | "low" })),
    series: [...byTime.values()].sort((a, b) => Date.parse(a.time) - Date.parse(b.time)),
  };
}

/* Open-Meteo history ------------------------------------------------------- */

type OpenMeteoDaily = { daily?: Record<string, Array<number | string | null>> };
type OpenMeteoHourly = { hourly?: { time: string[]; sea_surface_temperature?: Array<number | null> } };

export async function fetchHistory(lat: number, lon: number): Promise<HistoryDay[]> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${coord(lat)}&longitude=${coord(lon)}` +
    `&daily=precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,temperature_2m_max,temperature_2m_min` +
    `&past_days=7&forecast_days=1&timezone=Europe%2FOslo&wind_speed_unit=ms`;
  const data = await fetchJson<OpenMeteoDaily>(url, 12 * HOUR);
  const daily = data.daily ?? {};
  const dates = (daily.time ?? []) as string[];
  const today = osloDate(new Date());
  return dates
    .map((date, index) => ({
      date,
      precip: num(daily.precipitation_sum?.[index]),
      windMax: num(daily.wind_speed_10m_max?.[index]),
      gustMax: num(daily.wind_gusts_10m_max?.[index]),
      windFrom: num(daily.wind_direction_10m_dominant?.[index]),
      tempMax: num(daily.temperature_2m_max?.[index]),
      tempMin: num(daily.temperature_2m_min?.[index]),
    }))
    .filter((day) => day.date < today);
}

export async function fetchSeaTempHistory(lat: number, lon: number): Promise<SeaTempDay[]> {
  const url =
    `https://marine-api.open-meteo.com/v1/marine?latitude=${coord(lat)}&longitude=${coord(lon)}` +
    `&hourly=sea_surface_temperature&past_days=30&forecast_days=1&timezone=Europe%2FOslo&cell_selection=sea`;
  const data = await fetchJson<OpenMeteoHourly>(url, DAY);
  const times = data.hourly?.time ?? [];
  const values = data.hourly?.sea_surface_temperature ?? [];
  const byDay = new Map<string, number[]>();
  times.forEach((time, index) => {
    const value = values[index];
    if (typeof value !== "number") return;
    const day = time.slice(0, 10);
    byDay.set(day, [...(byDay.get(day) ?? []), value]);
  });
  return [...byDay.entries()].map(([date, list]) => ({ date, mean: Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10 }));
}

/* Combined ----------------------------------------------------------------- */

export async function getConditions(lat: number, lon: number, options: ConditionsOptions = {}): Promise<Conditions> {
  const notes: Conditions["notes"] = {};
  const skipSea = options.freshwater ? "Ferskvann – ingen tidevanns- eller havdata." : null;
  const skipTide = skipSea ?? (options.abroad ? "Tidevannsdata finnes bare for norskekysten." : null);

  const settle = async <T,>(part: keyof Conditions["notes"], skip: string | null, task: () => Promise<T>): Promise<T | null> => {
    if (skip) {
      notes[part] = skip;
      return null;
    }
    try {
      return await task();
    } catch {
      notes[part] = "Ikke tilgjengelig akkurat nå.";
      return null;
    }
  };

  const [forecast, ocean, tideResult, history, seaTemp] = await Promise.all([
    settle("forecast", null, () => fetchForecast(lat, lon)),
    settle("ocean", skipSea, () => fetchOcean(lat, lon)),
    settle("tide", skipTide, () => fetchTide(lat, lon)),
    settle("history", null, () => fetchHistory(lat, lon)),
    settle("seaTemp", skipSea, () => fetchSeaTempHistory(lat, lon)),
  ]);

  let tide: Tide | null = null;
  if (tideResult && "unavailable" in tideResult) notes.tide = tideResult.unavailable;
  else tide = tideResult;

  const oceanHours = ocean?.filter((hour) => hour.seaTemp !== null || hour.waveHeight !== null) ?? null;
  if (ocean && oceanHours?.length === 0) notes.ocean = "Ingen havmodelldata for dette punktet.";

  return {
    generatedAt: new Date().toISOString(),
    forecast,
    ocean: oceanHours && oceanHours.length > 0 ? oceanHours : null,
    tide,
    history,
    seaTemp: seaTemp && seaTemp.length > 0 ? seaTemp : null,
    notes,
  };
}
