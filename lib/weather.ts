export type Forecast = {
  airTemperature?: number;
  windSpeed?: number;
  windDirection?: number;
  symbol?: string;
};

export async function fetchForecast(lat: number, lon: number): Promise<Forecast | null> {
  if (!validCoordinates(lat, lon)) return null;
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;
  const response = await fetch(url, {
    headers: {
      "user-agent": process.env.MET_USER_AGENT ?? "dykkepedia.no/0.1 dykking@nif.idrett.no",
      accept: "application/json",
    },
    next: { revalidate: 1800 },
    signal: AbortSignal.timeout(6000),
  }).catch(() => null);
  if (!response?.ok) return null;

  const data = await response.json();
  const first = data?.properties?.timeseries?.[0];
  const details = first?.data?.instant?.details ?? {};
  const nextHour = first?.data?.next_1_hours?.summary?.symbol_code;

  return {
    airTemperature: details.air_temperature,
    windSpeed: details.wind_speed,
    windDirection: details.wind_from_direction,
    symbol: nextHour,
  };
}

export function validCoordinates(lat: number, lon: number) {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}
