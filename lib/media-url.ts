export function mediaUrl(filePath: string | null | undefined) {
  if (!filePath) return null;
  const normalized = filePath.startsWith("images/") ? filePath : `images/${filePath}`;
  return `https://dykkepedia.com/mediawiki/${normalized.split("/").map(encodeURIComponent).join("/")}`;
}
