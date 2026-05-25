import { normalizeFilename } from "@/lib/utils";

export type ContentBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; html: string }
  | { type: "list"; items: string[] }
  | { type: "image"; filename: string; caption?: string }
  | { type: "youtube"; videoId: string };

export type ParsedWikiText = {
  infoboxType: string | null;
  infobox: Record<string, string>;
  categories: string[];
  imageRefs: string[];
  blocks: ContentBlock[];
};

const INFOBOX_RE = /\{\{\s*(Infoboks\s+[^|}\n]+)([\s\S]*?)(?:\n\}\}|\}\})/i;
const CATEGORY_RE = /\[\[Kategori:([^\]|\n]+)(?:\|[^\]]*)?\]\]/gi;
const IMAGE_RE = /\[\[(?:Fil|File|Bilde|Image):([^\]|]+)(?:\|([^\]]+))?\]\]/gi;

export function parseWikiText(text: string): ParsedWikiText {
  const infoboxMatch = text.match(INFOBOX_RE);
  const infoboxType = infoboxMatch?.[1]?.trim().toLowerCase() ?? null;
  const infobox = infoboxMatch ? parseInfoboxBody(infoboxMatch[2] ?? "") : {};
  const categories = [...text.matchAll(CATEGORY_RE)].map((match) => match[1].trim());
  const imageRefs = [...text.matchAll(IMAGE_RE)].map((match) => normalizeFilename(match[1]));
  const body = stripMeta(text.replace(INFOBOX_RE, ""));

  return {
    infoboxType,
    infobox,
    categories,
    imageRefs,
    blocks: parseBlocks(body),
  };
}

export function parseCoordinates(value: string | undefined) {
  if (!value) return null;
  const normalized = value.replace(/\s+/g, " ").trim();
  const decimalPair = normalized.match(/(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)/);
  if (decimalPair) {
    const lat = Number(decimalPair[1]);
    const lon = Number(decimalPair[2]);
    if (validCoordinates(lat, lon)) return { lat, lon };
  }

  const directional = normalized.match(/(\d{1,2}(?:\.\d+)?)\s*([NS])\s*[, ]\s*(\d{1,3}(?:\.\d+)?)\s*([EW])/i);
  if (directional) {
    const lat = Number(directional[1]) * (directional[2].toUpperCase() === "S" ? -1 : 1);
    const lon = Number(directional[3]) * (directional[4].toUpperCase() === "W" ? -1 : 1);
    if (validCoordinates(lat, lon)) return { lat, lon };
  }

  return null;
}

export function classifyInfobox(type: string | null) {
  if (!type) return "article";
  if (type.includes("dykkested")) return "dive_site";
  if (type.includes("vrak")) return "wreck";
  if (type.includes("klubb")) return "club";
  if (type.includes("butikk")) return "shop";
  return "article";
}

function parseInfoboxBody(body: string) {
  const fields: Record<string, string> = {};
  const lines = body.split(/\r?\n/);
  let currentKey: string | null = null;

  for (const line of lines) {
    const field = line.match(/^\s*\|\s*([^=\n]+?)\s*=\s*(.*)$/);
    if (field) {
      currentKey = field[1].trim().toLowerCase();
      fields[currentKey] = field[2].trim();
      continue;
    }
    if (currentKey && line.trim()) {
      fields[currentKey] = `${fields[currentKey]}\n${line.trim()}`.trim();
    }
  }

  return fields;
}

function parseBlocks(text: string): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  const listItems: string[] = [];
  const paragraphs: string[] = [];

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: "list", items: listItems.splice(0).map(renderInline) });
    }
  };
  const flushParagraph = () => {
    if (paragraphs.length > 0) {
      blocks.push({ type: "paragraph", html: renderInline(paragraphs.splice(0).join(" ")) });
    }
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    const youtube = line.match(/^\{\{#ev:youtube\|([^}]+)\}\}$/i);
    if (youtube) {
      flushParagraph();
      flushList();
      const videoId = extractYoutubeId(youtube[1].trim());
      if (videoId) blocks.push({ type: "youtube", videoId });
      continue;
    }

    const image = line.match(/^\[\[(?:Fil|File|Bilde|Image):([^\]|]+)(?:\|([^\]]+))?\]\]$/i);
    if (image) {
      flushParagraph();
      flushList();
      blocks.push({ type: "image", filename: normalizeFilename(image[1]), caption: image[2]?.split("|").at(-1)?.trim() });
      continue;
    }

    const heading = line.match(/^(={2,6})\s*(.*?)\s*\1$/);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", level: Math.min(heading[1].length, 4), text: stripMarkup(heading[2]) });
      continue;
    }

    if (line.startsWith("*")) {
      flushParagraph();
      listItems.push(line.replace(/^\*+\s*/, ""));
      continue;
    }

    paragraphs.push(line);
  }

  flushParagraph();
  flushList();
  return blocks;
}

function extractYoutubeId(url: string): string | null {
  const m = url.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m?.[1] ?? null;
}

function stripMeta(text: string) {
  return text
    .replace(/__NOTOC__/g, "")
    .replace(CATEGORY_RE, "")
    .replace(/\{\{kart\}\}/gi, "")
    .replace(/\{\{(?!#ev:)[^}\n]+\}\}/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n");
}

function renderInline(value: string) {
  const escaped = escapeHtml(value);
  return escaped
    .replace(/'''([^']+)'''/g, "<strong>$1</strong>")
    .replace(/''([^']+)''/g, "<em>$1</em>")
    .replace(/\[\[(?:Fil|File|Bilde|Image):[^\]]+\]\]/gi, "")
    .replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, (_match, target, label) => `<a href="${wikiHref(String(target))}">${label}</a>`)
    .replace(/\[\[([^\]]+)\]\]/g, (_match, target) => `<a href="${wikiHref(String(target))}">${stripMarkup(String(target))}</a>`)
    .replace(/\[(https?:\/\/[^\s\]]+)\s+([^\]]+)\]/g, '<a href="$1" rel="nofollow noreferrer">$2</a>');
}

function wikiHref(target: string) {
  const [rawPage, fragment] = target.trim().replace(/^:/, "").split("#");
  const page = rawPage.replace(/^Category:/i, "Kategori:").replaceAll(" ", "_");
  const hash = fragment ? `#${encodeURIComponent(fragment.trim().replaceAll(" ", "_"))}` : "";
  return `/wiki/${encodeURIComponent(page)}${hash}`;
}

function stripMarkup(value: string) {
  return value.replace(/'{2,3}/g, "").replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, "$1");
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function validCoordinates(lat: number, lon: number) {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}
