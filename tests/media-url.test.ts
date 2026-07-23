import { describe, expect, it } from "vitest";
import { mediaUrl } from "@/lib/media-url";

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
