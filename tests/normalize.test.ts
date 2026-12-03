import { describe, expect, it } from "vitest";
import { depthExceedsLevel } from "@/lib/cmas";
import { deriveTags, parseAccess, parseCoordinates, parseDepth, parseGas, parseLevel, parseList, parseUrl } from "@/lib/content/normalize";

describe("parseLevel", () => {
  it("maps Dykkepedia levels to CMAS levels and records conflicts", () => {
    expect(parseLevel("1", ["Blomster", "nivå_1", "Nivå_2"])).toEqual({ levels: ["1", "2"], min: "1", raw: "1", conflict: true });
    expect(parseLevel("Nivå 3 / Trimix", [])).toEqual({ levels: ["3", "trimix"], min: "3", raw: "Nivå 3 / Trimix", conflict: false });
    expect(parseLevel("Alle", [])?.levels).toEqual(["1", "2", "3"]);
    expect(parseLevel("OWD", [])?.min).toBe("1");
    expect(parseLevel("cave", [])?.levels).toEqual(["cave"]);
    expect(parseLevel(undefined, ["Nivå Junior"])?.min).toBe("junior");
    expect(parseLevel("ukjent", [])).toEqual({ levels: [], min: null, raw: "ukjent", conflict: false });
    expect(parseLevel(undefined, ["Vrak"])).toBeNull();
  });
});

describe("parseDepth", () => {
  it("reads ranges, open ranges and single values", () => {
    expect(parseDepth("0-30+", "dive_site")).toMatchObject({ min: 0, max: 30, open: true });
    expect(parseDepth("17-22m", "wreck")).toMatchObject({ min: 17, max: 22, open: false });
    expect(parseDepth("5m til 40m+", "dive_site")).toMatchObject({ min: 5, max: 40, open: true });
    expect(parseDepth("30 meter", "dive_site")).toMatchObject({ min: null, max: 30 });
    expect(parseDepth("ca 40m", "wreck")).toMatchObject({ min: 40, max: 40 });
    expect(parseDepth("til 25 meter", "wreck")).toMatchObject({ min: null, max: 25 });
    expect(parseDepth("så dypt man vil", "dive_site")).toMatchObject({ min: null, max: null, open: true });
    expect(parseDepth("", "dive_site")).toBeNull();
  });

  it("flags wrecks lying below the certified depth of their level", () => {
    expect(depthExceedsLevel(45, "2")).toBe(30);
    expect(depthExceedsLevel(25, "1")).toBe(20);
    expect(depthExceedsLevel(15, "1")).toBeNull();
    expect(depthExceedsLevel(60, "3")).toBeNull();
  });
});

describe("parseAccess", () => {
  it("separates shore and boat access", () => {
    expect(parseAccess("Båt nødvendig", [])).toMatchObject({ shore: false, boat: true });
    expect(parseAccess("Fra land", [])).toMatchObject({ shore: true, boat: false });
    expect(parseAccess("God, både fra land og båt", [])).toMatchObject({ shore: true, boat: true });
    expect(parseAccess("båt og pent vær", [])).toMatchObject({ shore: false, boat: true });
    expect(parseAccess("Lett", [])).toMatchObject({ shore: true, boat: false });
    expect(parseAccess("", [])).toBeNull();
  });
});

describe("parseCoordinates", () => {
  it("reads decimal and degree-minute positions", () => {
    expect(parseCoordinates("60.392691, 5.255070")).toEqual({ lat: 60.392691, lon: 5.25507 });
    expect(parseCoordinates("62° 43.455',  6° 58.923'")).toEqual({ lat: 62.72425, lon: 6.98205 });
    expect(parseCoordinates(`N64º24'10" - Ø10º26'32"`)).toEqual({ lat: 64.402778, lon: 10.442222 });
    expect(parseCoordinates("ca 67°52'N, 014°28'Ø")).toEqual({ lat: 67.866667, lon: 14.466667 });
    expect(parseCoordinates("Haugalandet")).toBeNull();
    expect(parseCoordinates(`N64º29'41" - Ø11º97'-5234"`)).toBeNull();
  });
});

describe("club and shop fields", () => {
  it("reads gas availability, links and tags", () => {
    const gas = parseGas({ luft: "Ja", nitrox: "ja", trimix: "nei" }, ["Gassfylling"]);
    expect(gas).toMatchObject({ air: true, nitrox: true, trimix: false });
    expect(deriveTags("club", ["Gassfylling", "Trimix"], gas)).toEqual(["gas", "nitrox", "trimix_gas"]);
    expect(deriveTags("dive_site", ["Ferskvann"], null, ["Dykkerforbud"])).toEqual(["diving_banned", "freshwater"]);
    expect(parseUrl("www.bsdk.no")).toBe("https://www.bsdk.no/");
    expect(parseUrl("[http://dykk.no Dykk]")).toBe("http://dykk.no/");
    expect(parseUrl("bergensportsdykkerklubb", "https://www.facebook.com/")).toBe("https://www.facebook.com/bergensportsdykkerklubb");
    expect(parseList("krabbe, kamskjell og [[Torsk|torsk]]; havmus")).toEqual(["Krabbe", "Kamskjell", "Torsk", "Havmus"]);
  });
});
