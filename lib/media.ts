import path from "node:path";
import { createClient } from "@libsql/client";

const db = createClient({
  url: process.env.TURSO_DATABASE_URL ?? "file:data/dykkepedia.sqlite",
  authToken: process.env.TURSO_AUTH_TOKEN,
});

export async function getMedia(parts: string[]) {
  const requested = parts.join("/");
  // Only whole ".." segments are refused: file names may hold two dots ("Tr50..jpg").
  if (!requested.startsWith("images/") || requested.split("/").some((part) => part === ".." || part === ".")) return null;

  const result = await db.execute({
    sql: "select path, content from media_files where path = ? limit 1",
    args: [requested],
  });
  const row = result.rows[0];
  if (!row || !(row.content instanceof ArrayBuffer)) return null;

  return {
    content: row.content,
    contentType: contentTypeFor(row.path as string),
  };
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
