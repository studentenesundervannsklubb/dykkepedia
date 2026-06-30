import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.env.DYKKEPEDIA_IMAGES_DIR
  ? path.resolve(process.env.DYKKEPEDIA_IMAGES_DIR)
  : path.resolve(process.cwd(), "images");

export async function resolveMediaPath(parts: string[]) {
  const requested = path.normalize(path.join(ROOT, ...parts));
  if (!requested.startsWith(ROOT + path.sep)) return null;
  try {
    const stat = await fs.stat(requested);
    if (!stat.isFile()) return null;
    return requested;
  } catch {
    return null;
  }
}

export function contentTypeFor(filePath: string) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".gif") return "image/gif";
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".mp4") return "video/mp4";
  return "application/octet-stream";
}
