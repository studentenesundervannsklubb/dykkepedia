import { NextRequest, NextResponse } from "next/server";
import { fetchForecast, validCoordinates } from "@/lib/weather";

export async function GET(request: NextRequest) {
  const lat = Number(request.nextUrl.searchParams.get("lat"));
  const lon = Number(request.nextUrl.searchParams.get("lon"));
  if (!validCoordinates(lat, lon)) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }

  const forecast = await fetchForecast(lat, lon);
  if (!forecast) {
    return NextResponse.json({ error: "Weather unavailable" }, { status: 502 });
  }
  return NextResponse.json(forecast);
}
