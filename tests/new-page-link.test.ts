import { describe, expect, it } from "vitest";
import { newPageHref, newPageStart } from "@/lib/doc/new-page";

describe("/ny from the map", () => {
  it("links with the kind and a five-decimal position", () => {
    expect(newPageHref("wreck", 60.392494, 5.253306)).toBe("/ny?type=vrak&lat=60.39249&lon=5.25331");
  });

  it("reads the link back", () => {
    expect(newPageStart({ type: "vrak", lat: "60.39249", lon: "5.25331" })).toEqual({ kind: "wreck", position: { lat: 60.39249, lon: 5.25331 } });
    expect(newPageStart({ type: ["klubb", "vrak"], lat: "-33.9", lon: "-151.2" })).toEqual({ kind: "club", position: { lat: -33.9, lon: -151.2 } });
  });

  it("ignores unknown kinds and bad positions", () => {
    expect(newPageStart({})).toEqual({ kind: null, position: null });
    expect(newPageStart({ type: "artikkel", lat: "60", lon: "5" })).toEqual({ kind: null, position: { lat: 60, lon: 5 } });
    expect(newPageStart({ type: "constructor" }).kind).toBeNull();
    for (const [lat, lon] of [
      ["91", "5"],
      ["60", "181"],
      ["", "5"],
      ["60", ""],
      ["NaN", "5"],
      ["Infinity", "5"],
      ["1e2", "5"],
      ["60", "0x10"],
    ]) {
      expect(newPageStart({ type: "vrak", lat, lon }).position).toBeNull();
    }
    expect(newPageStart({ lat: "60" }).position).toBeNull();
  });
});
