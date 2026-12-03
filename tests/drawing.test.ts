import { describe, expect, it } from "vitest";
import { formatLength, lineLength, simplify, smooth, tidyStroke, type XY } from "@/lib/drawing";

describe("simplify", () => {
  it("drops points that sit on the line", () => {
    const line: XY[] = [[0, 0], [1, 0.1], [2, -0.1], [3, 0], [4, 0]];
    expect(simplify(line, 0.5)).toEqual([[0, 0], [4, 0]]);
  });

  it("keeps a real corner", () => {
    const corner: XY[] = [[0, 0], [5, 0], [10, 0], [10, 5], [10, 10]];
    expect(simplify(corner, 0.5)).toEqual([[0, 0], [10, 0], [10, 10]]);
  });
});

describe("smooth", () => {
  it("keeps both ends and rounds the corner", () => {
    const result = smooth([[0, 0], [10, 0], [10, 10]], 1);
    expect(result[0]).toEqual([0, 0]);
    expect(result.at(-1)).toEqual([10, 10]);
    expect(result).not.toContainEqual([10, 0]);
  });

  it("leaves two-point lines alone", () => {
    expect(smooth([[0, 0], [1, 1]])).toEqual([[0, 0], [1, 1]]);
  });
});

describe("tidyStroke", () => {
  it("turns a jittery trace into fewer, smoother points", () => {
    const trace: XY[] = Array.from({ length: 200 }, (_, i) => [i, Math.sin(i / 20) * 30 + (i % 2 ? 0.6 : -0.6)]);
    const tidy = tidyStroke(trace);
    expect(tidy.length).toBeLessThan(trace.length);
    expect(tidy[0]).toEqual(trace[0]);
    expect(tidy.at(-1)).toEqual(trace.at(-1));
  });
});

describe("lineLength", () => {
  it("measures one minute of latitude as about one nautical mile", () => {
    expect(lineLength([[5, 60], [5, 60 + 1 / 60]])).toBeCloseTo(1853, -1);
  });

  it("formats short and long distances", () => {
    expect(formatLength(243)).toBe("245 m");
    expect(formatLength(1530)).toBe("1,5 km");
  });
});
