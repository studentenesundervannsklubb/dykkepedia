import { CloudSun, Waves } from "lucide-react";
import { Surface } from "@/components/ui";
import { fetchForecast } from "@/lib/weather";

export async function WeatherPanel({ lat, lon }: { lat: number; lon: number }) {
  const forecast = await fetchForecast(lat, lon);

  return (
    <Surface className="p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <CloudSun className="size-4" aria-hidden />
        Vær
      </div>
      {forecast ? (
        <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <Fact label="Luft" value={forecast.airTemperature !== undefined ? `${forecast.airTemperature}°C` : "Ukjent"} />
          <Fact label="Vind" value={forecast.windSpeed !== undefined ? `${forecast.windSpeed} m/s` : "Ukjent"} />
          <Fact label="Retning" value={forecast.windDirection !== undefined ? `${Math.round(forecast.windDirection)}°` : "Ukjent"} />
          <Fact label="Varsel" value={forecast.symbol ?? "Ukjent"} />
        </div>
      ) : (
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Værdata er ikke tilgjengelig akkurat nå.</p>
      )}
      <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        <Waves className="size-3.5" aria-hidden />
        Data fra MET Norway Locationforecast
      </div>
    </Surface>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-bold">{value}</dd>
    </div>
  );
}
