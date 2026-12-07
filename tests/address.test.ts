/**
 * Finding a position from an address (lib/address.ts). No network: Geonorge's answer is recorded
 * (tests/fixtures/geonorge-adresser-plurdalsveien-1495.json, 2026-12-07).
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { addressLabel, addressQuery, addressSearch, hitsFromGeonorge, nameCase } from "@/lib/address";

const plurdalsveien = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "geonorge-adresser-plurdalsveien-1495.json"), "utf8"));

describe("addressQuery", () => {
  it("keeps the street and postcode lines of a pasted letterhead", () => {
    const pasted = "Plura Valley AS\nPlurdalsveien 1495\n8615 Skonseng, Norway\nOrg nr 918 543 740\n";
    expect(addressQuery(pasted)).toBe("Plurdalsveien 1495, 8615 Skonseng");
    expect(addressQuery("Plura Valley AS\r\nPlurdalsveien 1495\r\n8615 Skonseng\r\nNorge")).toBe("Plurdalsveien 1495, 8615 Skonseng");
  });

  it("reads the same address on one line, with a letter after the number and a VAT number", () => {
    expect(addressQuery("Plurdalsveien 1495, 8615 Skonseng, Norway")).toBe("Plurdalsveien 1495, 8615 Skonseng");
    expect(addressQuery("Dykkesenteret AS, Strandkaien 2 B, 5013 Bergen, NO 999 888 777 MVA")).toBe("Strandkaien 2 B, 5013 Bergen");
  });

  it("does not take a four-digit house number for a postcode", () => {
    expect(addressQuery("Plurdalsveien 1495")).toBe("Plurdalsveien 1495");
  });

  it("leaves what is being typed alone", () => {
    expect(addressQuery("Plurdalsv")).toBe("Plurdalsv");
    expect(addressQuery("  Keiser Wilhelms   gate 22 Ålesund ")).toBe("Keiser Wilhelms gate 22 Ålesund");
  });
});

describe("addressSearch", () => {
  it("makes every word a prefix", () => {
    expect(addressSearch("Plurdalsveien 1495, 8615 Skonseng")).toBe("Plurdalsveien* 1495* 8615* Skonseng*");
    expect(addressSearch("Plurdalsv")).toBe("Plurdalsv*");
  });

  it("asks nothing for less than three letters, or for wildcards alone", () => {
    expect(addressSearch("Pl")).toBeNull();
    expect(addressSearch("*?*")).toBeNull();
  });
});

describe("nameCase", () => {
  it("writes the register's capitals as names", () => {
    expect(nameCase("SKONSENG")).toBe("Skonseng");
    expect(nameCase("MO I RANA")).toBe("Mo i Rana");
    expect(nameCase("NORD-AURDAL")).toBe("Nord-Aurdal");
    expect(nameCase("ÅLESUND")).toBe("Ålesund");
  });
});

describe("hitsFromGeonorge", () => {
  it("reads the point of Plura Valley's address, to five decimals", () => {
    const hits = hitsFromGeonorge(plurdalsveien);
    expect(hits).toEqual([{ address: "Plurdalsveien 1495", postcode: "8615", place: "Skonseng", municipality: "Rana", lat: 66.28217, lon: 14.73153 }]);
    expect(addressLabel(hits[0])).toBe("Plurdalsveien 1495, 8615 Skonseng");
  });

  it("skips addresses without a point, and an empty answer", () => {
    expect(hitsFromGeonorge({ adresser: [{ adressetekst: "Et sted 1" }] })).toEqual([]);
    expect(hitsFromGeonorge({})).toEqual([]);
  });
});
