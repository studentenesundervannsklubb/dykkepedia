// @vitest-environment node
import { describe, expect, it } from "vitest";
import { normalizeArchiveFiles, placePictures } from "@/lib/content/archive-files";
import type { PublicComment } from "@/lib/checkins/rules";
import { parseCheckin } from "@/lib/checkins/rules";
import { checkinPictures, describeDate, normalizeWhen, timelineGroups } from "@/lib/checkins/timeline";
import type { Block } from "@/lib/doc/model";

/** The shape the old-wiki sync writes to content/archive/files.json (keys are media paths). */
const FILES = normalizeArchiveFiles({
  "images/a/aa/Hero.jpg": { taken: "2009:07:18 13:36:10", uploaded: "2010-01-02T10:00:00Z", places: [{ slug: "Stedet", reason: "page" }] },
  "images/b/bb/Galleri.jpg": { uploaded: "2012-05-08T22:30:00Z", places: [{ slug: "Stedet", reason: "page" }] },
  "images/c/cc/Gammel.jpg": { taken: "2008-03-01T09:15:00", width: 800, height: 600, places: [{ slug: "Stedet", reason: "old-version" }] },
  // Size from content/media.json.
  "images/4/4b/025.JPG": { places: [{ slug: "Stedet", reason: "filename" }, { slug: "Annet", reason: "page" }] },
  "images/d/dd/Annet.jpg": { taken: "2001-01-01", width: 10, height: 10, places: [{ slug: "Annet", reason: "description" }] },
  "images/e/ee/Kart.pdf": { places: [{ slug: "Stedet", reason: "description" }] },
  "images/f/ff/Bare-side.jpg": { width: 10, height: 10, places: [{ slug: "Stedet", reason: "page" }] },
  broken: "not a record",
});

const image = (file: string, width = 100, height = 80) => ({ file, src: `images/${file}`, width, height });
const page = {
  slug: "Stedet",
  image: { src: "images/a/aa/Hero.jpg", width: 1200, height: 800, alt: "" },
  imageCaption: [{ t: "text" as const, v: "Utsikt mot  nord" }],
  blocks: [
    { type: "image", image: image("a/aa/Hero.jpg"), float: "none", framed: false },
    { type: "gallery", images: [image("b/bb/Galleri.jpg"), image("x/xx/Udatert.jpg")] },
  ] as Block[],
};

describe("placePictures", () => {
  const pictures = placePictures(page, FILES);

  it("takes the page's pictures once each, dated from the file records", () => {
    const own = pictures.filter((picture) => picture.origin === "page");
    expect(own.map((picture) => picture.src)).toEqual(["/media/images/a/aa/Hero.jpg", "/media/images/b/bb/Galleri.jpg", "/media/images/x/xx/Udatert.jpg"]);
    expect(own[0]).toMatchObject({ date: "2009-07-18T13:36", dateKind: "taken", caption: "Utsikt mot nord" });
    // An upload time in UTC is a moment: its date in Norway.
    expect(own[1]).toMatchObject({ date: "2012-05-09", dateKind: "uploaded" });
    expect(own[2]).toMatchObject({ date: null, dateKind: null });
  });

  it("adds the place's other archive pictures, not those of other places or on the page only", () => {
    const archive = pictures.filter((picture) => picture.origin === "archive");
    expect(archive.map((picture) => [picture.src, picture.width, picture.height])).toEqual([
      ["/media/images/c/cc/Gammel.jpg", 800, 600],
      ["/media/images/4/4b/025.JPG", 2272, 1704],
    ]);
  });

  it("works without any file records", () => {
    expect(placePictures(page, new Map()).map((picture) => picture.date)).toEqual([null, null, null]);
  });

  it("dates pictures uploaded in the editor by the camera, else by the upload", () => {
    const uploaded = (upload: number) => ({ file: `side-${upload}.jpg`, upload, width: 100, height: 80, credit: "Kari" });
    const withUploads = { ...page, blocks: [{ type: "gallery", images: [uploaded(7), uploaded(8), uploaded(9)] }] as Block[] };
    const dates = new Map([
      [7, { taken: "2021-06-03T22:13:47", uploaded: "2026-12-05T18:00:27.129Z" }],
      [8, { taken: null, uploaded: "2026-12-05T23:30:00.000Z" }],
    ]);
    const own = placePictures(withUploads, new Map(), dates).filter((picture) => picture.key.startsWith("page:upload:"));
    expect(own.map((picture) => [picture.src, picture.date, picture.dateKind, picture.credit])).toEqual([
      ["/bilder/side/7/stor.jpg", "2021-06-03T22:13", "taken", "Kari"],
      ["/bilder/side/8/stor.jpg", "2026-12-06", "uploaded", "Kari"],
      ["/bilder/side/9/stor.jpg", null, null, "Kari"],
    ]);
  });
});

describe("timeline", () => {
  const comment = (id: number, photos: PublicComment["photos"], checkin: PublicComment["checkin"] = null): PublicComment => ({
    id,
    author: "Kari",
    body: "Fin sikt",
    createdAt: "2026-12-04T23:30:00.000Z",
    mine: false,
    checkin,
    photos,
  });
  const photo = (id: number, takenAt: string | null) => ({ id, width: 2048, height: 1536, smallWidth: 640, smallHeight: 480, photographer: "Kari", takenAt });

  it("dates check-in photos by the camera, else the dive, else the day posted in Norway", () => {
    const pictures = checkinPictures([
      comment(1, [photo(10, "2024-03-12T10:42:05")]),
      comment(2, [photo(11, null)], { divedOn: "2023-08-01", visibility: null, waterTemp: null, depth: null }),
      comment(3, [photo(12, null)]),
    ]);
    expect(pictures.map((picture) => [picture.date, picture.dateKind])).toEqual([
      ["2024-03-12T10:42", "taken"],
      ["2023-08-01", "dived"],
      ["2026-12-05", "posted"],
    ]);
    expect(pictures[0]).toMatchObject({ src: "/bilder/innsjekk/10/stor.jpg", thumb: "/bilder/innsjekk/10/liten.jpg", credit: "Kari" });
    expect(describeDate(pictures[0])).toBe("Tatt 12. mars 2024 kl. 10.42");
    expect(describeDate(pictures[1])).toBe("Dykket 1. august 2023");
  });

  it("groups newest first by year, undated last", () => {
    const pictures = [...placePictures(page, FILES), ...checkinPictures([comment(1, [photo(10, "2024-03-12T10:42:05")])])];
    const groups = timelineGroups(pictures);
    expect(groups.map((group) => group.label)).toEqual(["2024", "2012", "2009", "2008", "Uten dato"]);
    expect(groups.at(-1)!.pictures.map((picture) => picture.src)).toEqual(["/media/images/x/xx/Udatert.jpg", "/media/images/4/4b/025.JPG"]);
  });

  it("reads the date formats it may meet", () => {
    expect(normalizeWhen("2009:07:18 13:36:10")).toBe("2009-07-18T13:36");
    expect(normalizeWhen("2009-07-18")).toBe("2009-07-18");
    expect(normalizeWhen("2009-07-18T23:30:00+00:00")).toBe("2009-07-19");
    expect(normalizeWhen("sometime")).toBeNull();
    expect(normalizeWhen(null)).toBeNull();
  });
});

describe("parseCheckin", () => {
  it("takes comma decimals and blanks", () => {
    expect(parseCheckin({ divedOn: "2026-12-05", visibility: "8,5", waterTemp: "", depth: 18 }, "2026-12-05")).toEqual({ divedOn: "2026-12-05", visibility: 8.5, waterTemp: null, depth: 18 });
  });

  it("allows tomorrow (another time zone) but not later", () => {
    expect(typeof parseCheckin({ divedOn: "2026-12-06" }, "2026-12-05")).toBe("object");
    expect(parseCheckin({ divedOn: "2026-12-07" }, "2026-12-05")).toMatch(/fram i tid/);
  });
});
