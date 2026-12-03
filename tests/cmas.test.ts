import { describe, expect, it } from "vitest";
import { depthExceedsLevel } from "@/lib/cmas";
import { validCoordinates } from "@/lib/geo";

describe("depthExceedsLevel", () => {
  it("flags wrecks lying below the certified depth of their level", () => {
    expect(depthExceedsLevel(45, "2")).toBe(30);
    expect(depthExceedsLevel(25, "1")).toBe(20);
    expect(depthExceedsLevel(15, "1")).toBeNull();
    expect(depthExceedsLevel(60, "3")).toBeNull();
  });
});

describe("validCoordinates", () => {
  it("accepts positions on the earth and refuses 0,0", () => {
    expect(validCoordinates(60.39, 5.32)).toBe(true);
    expect(validCoordinates(0, 0)).toBe(false);
    expect(validCoordinates(91, 5)).toBe(false);
    expect(validCoordinates(Number.NaN, 5)).toBe(false);
  });
});
