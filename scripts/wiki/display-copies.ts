/**
 * Display copies of the largest pictures, so the image resizer never waits
 * on a large original (docs/picture-facts.md): at most 2560 px on the long
 * side, JPEG quality 85, turned upright by its EXIF orientation, sRGB, no
 * metadata. Each is stored in media_files under display/<original path>
 * (lib/media-url.ts `displayPath`); pages show it, links keep the original.
 *
 *   bun scripts/wiki/display-copies.ts
 *     makes the missing copies in the local data/dykkepedia.sqlite and writes
 *     content/display-copies.json (original path → the copy's size)
 *   MEDIA_URL=libsql://… MEDIA_TOKEN=… bun scripts/wiki/display-copies.ts
 *     copies the copies listed in content/display-copies.json from the local
 *     database to Turso, byte for byte; run it before deploying the list
 *
 * Adds rows only, and only missing ones; never changes or removes one. A
 * second run adds nothing and leaves the list as it was.
 */
import { createClient, type Client } from "@libsql/client";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { displayPath } from "@/lib/media-url";

/**
 * Which originals get a copy. Bytes: a cold read from Turso of a 4.3 MB
 * original took 5.65 s, past the resizer's ~5 s, and smaller reads were
 * timed at about one second a megabyte; 2 MB keeps well inside. Pixels:
 * the resizer does not resize originals over ~67 MP at all, and decoding
 * one over 25 MP is slow work for every width asked.
 */
const OVER_BYTES = 2_000_000;
const OVER_PIXELS = 25_000_000;
const LONG_SIDE = 2560;
const QUALITY = 85;
/** A copy is kept only when it is under the byte threshold itself and under 60% of its original; otherwise the original is shown as before. */
const MAX_COPY_BYTES = OVER_BYTES;
const MAX_COPY_SHARE = 0.6;

const ROOT = process.cwd();
const LIST = path.join(ROOT, "content", "display-copies.json");
const local = createClient({ url: `file:${path.join(ROOT, "data", "dykkepedia.sqlite")}` });

type Size = { width: number; height: number };

async function blob(db: Client, storedPath: string): Promise<Buffer | null> {
  const row = (await db.execute({ sql: "select content from media_files where path = ? limit 1", args: [storedPath] })).rows[0];
  return row && row.content instanceof ArrayBuffer ? Buffer.from(row.content) : null;
}

async function byteLength(db: Client, storedPath: string): Promise<number | null> {
  const row = (await db.execute({ sql: "select length(content) as bytes from media_files where path = ? limit 1", args: [storedPath] })).rows[0];
  return row ? Number(row.bytes) : null;
}

/** One entry per line, sorted, so the file only changes where a copy does. */
function writeList(list: Map<string, Size>) {
  const keys = [...list.keys()].sort();
  const lines = keys.map((key) => `${JSON.stringify(key)}: {"width": ${list.get(key)!.width}, "height": ${list.get(key)!.height}}`);
  fs.writeFileSync(LIST, keys.length ? `{\n${lines.join(",\n")}\n}\n` : "{}\n");
}

async function makeCopies() {
  const index = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "media.json"), "utf8")) as Record<string, [string, number?, number?]>;
  const pixels = new Map(Object.values(index).map(([stored, width, height]) => [stored, (width ?? 0) * (height ?? 0)]));
  const originals = (await local.execute("select path, length(content) as bytes from media_files where path like 'images/%' order by path")).rows.map((row) => ({
    path: row.path as string,
    bytes: Number(row.bytes),
  }));

  const list = new Map<string, Size>();
  const taken = new Set<string>();
  const skipped: string[] = [];
  let added = 0;
  let addedBytes = 0;
  let largest = { path: "", bytes: 0 };
  for (const original of originals) {
    if (!/\.(jpe?g|png|webp|tiff?)$/i.test(original.path)) continue;
    if (original.bytes <= OVER_BYTES && (pixels.get(original.path) ?? 0) <= OVER_PIXELS) continue;
    const copyPath = displayPath(original.path);
    if (taken.has(copyPath)) throw new Error(`two originals would share ${copyPath}`);
    taken.add(copyPath);

    let copy = await blob(local, copyPath);
    if (!copy) {
      const bytes = (await blob(local, original.path))!;
      const image = sharp(bytes, { limitInputPixels: false });
      const meta = await image.metadata();
      // A JPEG has no transparency: such a picture keeps being shown from its original.
      if (meta.hasAlpha && !(await image.stats()).isOpaque) {
        skipped.push(`${original.path}: has transparent pixels`);
        continue;
      }
      const made = await sharp(bytes, { limitInputPixels: false })
        .rotate()
        .resize({ width: LONG_SIDE, height: LONG_SIDE, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        // Screenshots and maps (PNG) keep full colour detail along thin lines and text.
        .jpeg({ quality: QUALITY, mozjpeg: true, chromaSubsampling: meta.format === "png" ? "4:4:4" : "4:2:0" })
        .toBuffer();
      if (made.length > MAX_COPY_BYTES || made.length > MAX_COPY_SHARE * original.bytes) {
        skipped.push(`${original.path}: copy ${(made.length / 1e6).toFixed(2)} MB of ${(original.bytes / 1e6).toFixed(2)} MB`);
        continue;
      }
      await local.execute({
        // filename_norm holds a path, which no file name can be (a "/"), so name lookups never find a copy.
        sql: "insert into media_files (filename_norm, filename, path, content) values (?, ?, ?, ?)",
        args: [copyPath, copyPath, copyPath, made],
      });
      copy = made;
      added += 1;
      addedBytes += made.length;
      console.log(`+ ${copyPath} (${(original.bytes / 1e6).toFixed(1)} → ${(made.length / 1e6).toFixed(2)} MB)`);
    }
    const { width, height } = await sharp(copy).metadata();
    list.set(original.path, { width: width!, height: height! });
    if (copy.length > largest.bytes) largest = { path: copyPath, bytes: copy.length };
  }

  writeList(list);
  const total = (await local.execute("select count(*) as n, coalesce(sum(length(content)), 0) as bytes from media_files where path like 'display/%'")).rows[0];
  for (const line of skipped) console.log(`  no copy: ${line}`);
  console.log(`${added} copies added (${(addedBytes / 1e6).toFixed(1)} MB); ${list.size} listed in content/display-copies.json`);
  console.log(`local database holds ${total.n} copies, ${(Number(total.bytes) / 1e6).toFixed(1)} MB; largest ${largest.path} ${(largest.bytes / 1e6).toFixed(2)} MB`);
}

async function pushCopies(url: string) {
  const target = createClient({ url, authToken: process.env.MEDIA_TOKEN });
  const list = JSON.parse(fs.readFileSync(LIST, "utf8")) as Record<string, Size>;
  let added = 0;
  let addedBytes = 0;
  let present = 0;
  const problems: string[] = [];
  for (const original of Object.keys(list)) {
    const copyPath = displayPath(original);
    if ((await byteLength(target, copyPath)) !== null) {
      present += 1;
      continue;
    }
    // The copy must be of the same picture: the target's original has to be the one the copy was made from.
    const [here, there] = await Promise.all([byteLength(local, original), byteLength(target, original)]);
    if (here === null || here !== there) {
      problems.push(`${original}: original is ${there === null ? "missing" : `${there} bytes`} there, ${here === null ? "missing" : `${here} bytes`} here`);
      continue;
    }
    const copy = await blob(local, copyPath);
    if (!copy) {
      problems.push(`${copyPath}: not in the local database; run without MEDIA_URL first`);
      continue;
    }
    await target.execute({
      sql: "insert into media_files (filename_norm, filename, path, content) values (?, ?, ?, ?)",
      args: [copyPath, copyPath, copyPath, copy],
    });
    added += 1;
    addedBytes += copy.length;
    console.log(`+ ${copyPath} (${(copy.length / 1e6).toFixed(2)} MB)`);
  }
  for (const line of problems) console.log(`  not copied: ${line}`);
  console.log(`${added} copies added to the remote database (${(addedBytes / 1e6).toFixed(1)} MB); ${present} were there already; ${problems.length} problems`);
  if (problems.length > 0) process.exitCode = 1;
}

if (process.env.MEDIA_URL) await pushCopies(process.env.MEDIA_URL);
else await makeCopies();
