import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(process.cwd(), "images");

export function resolveMediaPath(parts: string[]) {
  const requested = path.normalize(path.join(ROOT, ...parts));
  if (!requested.startsWith(ROOT + path.sep)) return null;
  if (!fs.existsSync(requested)) return null;
  const stat = fs.statSync(requested);
  if (!stat.isFile()) return null;
  return requested;
}

export function mediaUrl(filePath: string | null | undefined) {
  if (!filePath) return null;
  return `/media/${filePath.replace(/^images\//, "").split("/").map(encodeURIComponent).join("/")}`;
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
