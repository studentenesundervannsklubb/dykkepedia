import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, CloudSunRain, Moon, Sun, type LucideIcon } from "lucide-react";

/** MET Norway symbol codes ("partlycloudy_day") to an icon and Norwegian label. */
const SYMBOLS: Array<{ test: RegExp; label: string; icon: LucideIcon }> = [
  { test: /thunder/, label: "Torden", icon: CloudLightning },
  { test: /^(light|heavy)?snowshowers/, label: "Snøbyger", icon: CloudSnow },
  { test: /^(light|heavy)?snow/, label: "Snø", icon: CloudSnow },
  { test: /^(light|heavy)?sleet/, label: "Sludd", icon: CloudSnow },
  { test: /^heavyrainshowers/, label: "Kraftige regnbyger", icon: CloudSunRain },
  { test: /^(light)?rainshowers/, label: "Regnbyger", icon: CloudSunRain },
  { test: /^heavyrain/, label: "Kraftig regn", icon: CloudRain },
  { test: /^lightrain/, label: "Lett regn", icon: CloudDrizzle },
  { test: /^rain/, label: "Regn", icon: CloudRain },
  { test: /^fog/, label: "Tåke", icon: CloudFog },
  { test: /^cloudy/, label: "Skyet", icon: Cloud },
  { test: /^partlycloudy/, label: "Delvis skyet", icon: CloudSun },
  { test: /^fair/, label: "Lettskyet", icon: CloudSun },
  { test: /^clearsky/, label: "Klarvær", icon: Sun },
];

export function weatherSymbol(code: string | null): { label: string; icon: LucideIcon } | null {
  if (!code) return null;
  const match = SYMBOLS.find((symbol) => symbol.test.test(code));
  if (!match) return null;
  if (match.icon === Sun && code.endsWith("_night")) return { label: match.label, icon: Moon };
  return match;
}
