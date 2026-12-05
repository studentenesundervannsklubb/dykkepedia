import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import displayCopies from "@/content/display-copies.json";
import { displayPath, displaySrc, mediaPathOf, mediaUrl, servablePath } from "@/lib/media-url";

// Stored paths are kept as the old wiki stored them; some are decomposed (NFD).
const HAGJEL = "images/c/c8/Hågjel2X_Saltrøa.jpg".normalize("NFD");
const TORNES = "images/0/08/Tornes_Småbåthavn.JPG".normalize("NFD");

describe("mediaUrl", () => {
  it("routes archived media through the local SQLite-backed endpoint", () => {
    expect(mediaUrl("images/0/04/Tigerorm Avset Drågen.jpg")).toBe(
      "/media/images/0/04/Tigerorm%20Avset%20Dr%C3%A5gen.jpg"
    );
  });

  it("normalizes paths that omit the images prefix", () => {
    expect(mediaUrl("0/00/Map1.gif")).toBe("/media/images/0/00/Map1.gif");
    expect(mediaUrl(null)).toBeNull();
  });
});

describe("mediaPathOf", () => {
  it("reads the stored path back from a /media address", () => {
    expect(mediaPathOf(mediaUrl(HAGJEL)!)).toBe(HAGJEL);
    expect(mediaPathOf("/media/images/1/1c/1989._MS_Fjordbuen,_ex._Nyhavn.jpg")).toBe("images/1/1c/1989._MS_Fjordbuen,_ex._Nyhavn.jpg");
  });

  it("is null for other addresses and broken escapes", () => {
    expect(mediaPathOf("/bilder/innsjekk/12/stor.jpg")).toBeNull();
    expect(mediaPathOf("/media/display/images/c/c8/X.jpg")).toBeNull();
    expect(mediaPathOf("/media/images/a/a2/%E0%A4%A.jpg")).toBeNull();
  });
});

describe("displayPath", () => {
  it("keeps the original's path under display/, ending in a JPEG name", () => {
    expect(displayPath("images/c/c5/Baug1X_Radbod.jpg")).toBe("display/images/c/c5/Baug1X_Radbod.jpg");
    expect(displayPath("images/0/03/Storvika.JPG")).toBe("display/images/0/03/Storvika.JPG");
    expect(displayPath("images/2/27/Krasno5.jpeg")).toBe("display/images/2/27/Krasno5.jpeg");
    expect(displayPath("images/a/ab/DMkart.png")).toBe("display/images/a/ab/DMkart.png.jpg");
  });
});

describe("displaySrc", () => {
  it("shows a listed picture by its display copy", () => {
    expect(displaySrc(mediaUrl("images/d/de/Torp_2_edited_permyran-1.jpg")!)).toBe("/media/display/images/d/de/Torp_2_edited_permyran-1.jpg");
    expect(displaySrc(mediaUrl("images/a/ab/DMkart.png")!)).toBe("/media/display/images/a/ab/DMkart.png.jpg");
  });

  it("finds decomposed (NFD) names as stored and keeps them so", () => {
    expect(displaySrc(mediaUrl(HAGJEL)!)).toBe(`/media/${displayPath(HAGJEL).split("/").map(encodeURIComponent).join("/")}`);
    expect(displaySrc(mediaUrl(TORNES)!)).toBe("/media/display/images/0/08/Tornes_Sma%CC%8Aba%CC%8Athavn.JPG");
  });

  it("leaves everything else as it is", () => {
    const small = mediaUrl("images/0/04/Tigerorm Avset Drågen.jpg")!;
    expect(displaySrc(small)).toBe(small);
    // The same name composed (NFC) is not the stored path.
    const composed = mediaUrl(HAGJEL.normalize("NFC"))!;
    expect(displaySrc(composed)).toBe(composed);
    expect(displaySrc("/bilder/innsjekk/12/stor.jpg")).toBe("/bilder/innsjekk/12/stor.jpg");
    expect(displaySrc("/media/images/a/a2/%E0%A4%A.jpg")).toBe("/media/images/a/a2/%E0%A4%A.jpg");
  });
});

describe("servablePath", () => {
  it("serves pictures and display copies", () => {
    expect(servablePath(["images", "a", "a2", "Kongstind.jpg"])).toBe("images/a/a2/Kongstind.jpg");
    expect(servablePath(["display", "images", "a", "ab", "DMkart.png.jpg"])).toBe("display/images/a/ab/DMkart.png.jpg");
    // File names may hold two dots.
    expect(servablePath(["images", "9", "9e", "Tr50..jpg"])).toBe("images/9/9e/Tr50..jpg");
  });

  it("refuses dot segments and anything outside images/ and display/images/", () => {
    expect(servablePath(["images", "..", "secret"])).toBeNull();
    expect(servablePath(["images", ".", "a.jpg"])).toBeNull();
    expect(servablePath(["display", "images", "..", "..", "x"])).toBeNull();
    expect(servablePath(["display", "..", "images", "a.jpg"])).toBeNull();
    // A decoded part may hold a slash ("%2F..").
    expect(servablePath(["images", "a/..", "b.jpg"])).toBeNull();
    expect(servablePath(["display", "a.jpg"])).toBeNull();
    expect(servablePath(["display", "other", "a.jpg"])).toBeNull();
    expect(servablePath(["checkins", "1.jpg"])).toBeNull();
    expect(servablePath(["images"])).toBeNull();
    expect(servablePath([])).toBeNull();
  });
});

describe("content/display-copies.json", () => {
  const media = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "content", "media.json"), "utf8")) as Record<string, [string, number?, number?]>;
  const index = new Map(Object.values(media).map(([stored, width, height]) => [stored, { width, height }]));
  const copies = displayCopies as Record<string, { width: number; height: number }>;

  it("lists only stored pictures, each with its own servable copy path", () => {
    const paths = new Set<string>();
    for (const original of Object.keys(copies)) {
      expect(index.has(original), original).toBe(true);
      const copy = displayPath(original);
      expect(servablePath(copy.split("/")), copy).toBe(copy);
      expect(paths.has(copy), copy).toBe(false);
      paths.add(copy);
    }
    expect(paths.size).toBeGreaterThan(0);
  });

  it("gives each copy at most 2560 px and its original's shape", () => {
    for (const [original, copy] of Object.entries(copies)) {
      expect(Math.max(copy.width, copy.height), original).toBeLessThanOrEqual(2560);
      const { width, height } = index.get(original)!;
      if (width && height) expect(Math.abs(copy.width / copy.height - width / height), original).toBeLessThan(0.01);
    }
  });
});
