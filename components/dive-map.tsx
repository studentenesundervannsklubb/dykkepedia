"use client";

import L from "leaflet";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import type { SiteSummary } from "@/lib/db";

type SiteWithDistance = SiteSummary & { distance?: number | null };

const icon = L.divIcon({
  className: "",
  html: '<span class="block size-5 rounded-full border-2 border-white bg-primary shadow-md ring-2 ring-primary/25"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

export function DiveMap({ sites, userPosition }: { sites: SiteWithDistance[]; userPosition: [number, number] | null }) {
  const [selected, setSelected] = useState<SiteWithDistance | null>(null);
  const center = userPosition ?? [63.7, 10.6];
  const zoom = userPosition ? 10 : 5;

  return (
    <>
      <MapContainer center={center} zoom={zoom} scrollWheelZoom className="z-0">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapSync userPosition={userPosition} />
        {userPosition ? <CircleMarker center={userPosition} radius={7} pathOptions={{ color: "#0b6f9b", fillOpacity: 0.8 }} /> : null}
        {sites.map((site) => (
          <Marker
            key={site.id}
            position={[site.lat, site.lon]}
            icon={icon}
            eventHandlers={{ click: () => setSelected(site) }}
          >
            <Popup>
              <strong>{site.title}</strong>
              <br />
              <Link href={`/wiki/${encodeURIComponent(site.slug)}`}>Åpne side</Link>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      {selected ? (
        <div className="absolute bottom-3 left-3 right-3 z-[600] rounded-lg border border-border bg-white p-4 shadow-panel sm:left-auto sm:w-96">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{labelFor(selected.kind)}</p>
              <h2 className="mt-1 text-lg font-bold">{selected.title}</h2>
            </div>
            <button className="rounded-md px-2 py-1 text-sm font-semibold text-muted-foreground" onClick={() => setSelected(null)}>
              Lukk
            </button>
          </div>
          {selected.excerpt ? <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">{selected.excerpt}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-muted-foreground">
            {selected.distance !== null && selected.distance !== undefined ? <span>{selected.distance.toFixed(1)} km unna</span> : null}
            {selected.level ? <span>Nivå {selected.level}</span> : null}
            {selected.depth ? <span>{selected.depth}</span> : null}
          </div>
          <Link
            href={`/wiki/${encodeURIComponent(selected.slug)}`}
            className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Åpne
          </Link>
        </div>
      ) : null}
    </>
  );
}

function MapSync({ userPosition }: { userPosition: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (userPosition) map.flyTo(userPosition, 10, { duration: 0.8 });
  }, [map, userPosition]);
  return null;
}

function labelFor(kind: string) {
  if (kind === "dive_site") return "Dykkeplass";
  if (kind === "wreck") return "Vrak";
  if (kind === "club") return "Klubb";
  if (kind === "shop") return "Butikk";
  return "Artikkel";
}
