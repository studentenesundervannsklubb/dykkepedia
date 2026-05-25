import Image from "next/image";
import { ContentBlock } from "@/lib/wiki-parser";
import { mediaUrl } from "@/lib/media-url";

export function WikiRenderer({
  blocks,
  images,
}: {
  blocks: ContentBlock[];
  images: Array<{ filename: string; path: string | null; thumbPath: string | null; caption: string | null }>;
}) {
  const imageByName = new Map(images.map((image) => [image.filename.toLowerCase(), image]));

  return (
    <div className="prose max-w-none">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          const Heading = `h${Math.min(block.level + 1, 4)}` as "h2" | "h3" | "h4";
          return <Heading key={index} className="border-b border-border pb-2 pt-4 text-2xl font-bold">{block.text}</Heading>;
        }
        if (block.type === "list") {
          return (
            <ul key={index} className="list-disc space-y-2 pl-6">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} dangerouslySetInnerHTML={{ __html: item }} />
              ))}
            </ul>
          );
        }
        if (block.type === "youtube") {
          return (
            <div key={index} className="overflow-hidden rounded-lg border border-border">
              <div className="relative" style={{ paddingBottom: "56.25%" }}>
                <iframe
                  src={`https://www.youtube.com/embed/${block.videoId}`}
                  title="YouTube video"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="absolute inset-0 h-full w-full"
                />
              </div>
            </div>
          );
        }
        if (block.type === "image") {
          const resolved = imageByName.get(block.filename.toLowerCase()) ?? images.find((image) => image.filename.toLowerCase() === block.filename.toLowerCase());
          const src = mediaUrl(resolved?.thumbPath ?? resolved?.path);
          if (!src) return null;
          return (
            <figure key={index} className="overflow-hidden rounded-lg border border-border bg-white">
              <Image src={src} alt={block.caption || block.filename} width={900} height={600} className="h-auto w-full object-cover" unoptimized />
              {block.caption ? <figcaption className="px-3 py-2 text-sm text-muted-foreground">{block.caption}</figcaption> : null}
            </figure>
          );
        }
        return <p key={index} dangerouslySetInnerHTML={{ __html: block.html }} />;
      })}
    </div>
  );
}
