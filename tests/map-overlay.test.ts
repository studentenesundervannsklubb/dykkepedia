import { describe, expect, it } from "vitest";
import { mapLabel } from "@/components/map/layers";
import { placeBeside } from "@/components/map/place-beside";

const area = { width: 800, height: 600 };
const card = { width: 320, height: 300 };
const options = { gap: 28, margin: 8 };

function inside(spot: { x: number; y: number }, box: { width: number; height: number }) {
  return spot.x >= 8 && spot.y >= 8 && spot.x + box.width <= area.width - 8 && spot.y + box.height <= area.height - 8;
}

describe("placeBeside", () => {
  it("puts the card right of the point, centred on it, when there is room", () => {
    const spot = placeBeside({ x: 200, y: 300 }, card, area, options);
    expect(spot).toEqual({ x: 228, y: 150, side: "right", fits: true });
  });

  it("goes left near the right edge", () => {
    const spot = placeBeside({ x: 700, y: 300 }, card, area, options);
    expect(spot.side).toBe("left");
    expect(spot.x + card.width).toBe(700 - 28);
  });

  it("goes below or above when neither side has room", () => {
    const narrow = { width: 400, height: 700 };
    expect(placeBeside({ x: 200, y: 100 }, card, narrow, options).side).toBe("below");
    expect(placeBeside({ x: 200, y: 600 }, card, narrow, options).side).toBe("above");
  });

  it("stays inside the map near every edge and corner, without covering the point", () => {
    for (const x of [0, 10, 400, 790, 800]) {
      for (const y of [0, 10, 300, 590, 600]) {
        const spot = placeBeside({ x, y }, card, area, options);
        expect(inside(spot, card)).toBe(true);
        expect(spot.fits).toBe(true);
        const coversPoint = x >= spot.x - 27 && x <= spot.x + card.width + 27 && y >= spot.y - 27 && y <= spot.y + card.height + 27;
        expect(coversPoint).toBe(false);
      }
    }
  });

  it("keeps a box larger than the room inside the map as far as it can", () => {
    const tall = { width: 320, height: 700 };
    const spot = placeBeside({ x: 100, y: 300 }, tall, area, options);
    expect(spot.fits).toBe(false);
    expect(spot.side).toBe("right");
    expect(spot.y).toBe(8);
  });
});

describe("mapLabel", () => {
  it("keeps names our glyphs cover", () => {
    expect(mapLabel("Kjøkøy – Ålesund «Øst»")).toBe("Kjøkøy – Ålesund «Øst»");
    expect(mapLabel("Šibenik’s wreck")).toBe("Šibenik’s wreck");
  });

  it("leaves out names with characters we have no glyphs for", () => {
    expect(mapLabel("Мурманск")).toBe("");
    expect(mapLabel("Vrak 🐟")).toBe("");
  });
});
