import { describe, expect, it } from "vitest";
import { besideAnchor } from "@/lib/anchor-position";

const screen = { width: 1280, height: 800 };
const panel = { width: 416, height: 480 };

describe("besideAnchor", () => {
  it("puts the panel above a button at the bottom right, lined up with its right edge", () => {
    const button = { top: 746, bottom: 790, left: 1130, right: 1270 };
    expect(besideAnchor(button, panel, screen)).toEqual({ left: 1270 - 416, bottom: 800 - 746 + 8, maxHeight: 746 - 16 });
  });

  it("lines up with the left edge of a link on the left, and below it when there is more room there", () => {
    const link = { top: 100, bottom: 120, left: 24, right: 160 };
    expect(besideAnchor(link, panel, screen)).toEqual({ left: 24, top: 128, maxHeight: 800 - 120 - 16 });
  });

  it("stays on screen", () => {
    expect(besideAnchor({ top: 700, bottom: 720, left: 2, right: 40 }, panel, screen).left).toBe(8);
    expect(besideAnchor({ top: 700, bottom: 720, left: 1250, right: 1300 }, panel, screen).left).toBe(1280 - 416 - 8);
  });

  it("stays at the edge of the screen when the anchor is scrolled out of view", () => {
    expect(besideAnchor({ top: 1035, bottom: 1055, left: 88, right: 226 }, panel, screen)).toEqual({ left: 88, bottom: 8, maxHeight: 784 });
    expect(besideAnchor({ top: -60, bottom: -40, left: 88, right: 226 }, panel, screen)).toEqual({ left: 88, top: 8, maxHeight: 784 });
  });

  it("takes the larger side when it fits on neither", () => {
    const tall = { width: 416, height: 900 };
    expect(besideAnchor({ top: 500, bottom: 520, left: 24, right: 160 }, tall, screen)).toMatchObject({ bottom: 308, maxHeight: 484 });
    expect(besideAnchor({ top: 200, bottom: 220, left: 24, right: 160 }, tall, screen)).toMatchObject({ top: 228, maxHeight: 564 });
  });
});
