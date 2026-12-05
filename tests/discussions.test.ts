// @vitest-environment node
/** The discussions tab on /oversikt: archived discussions, with versions saved here laid over them. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PageDoc } from "@/lib/doc/page-doc";

// lib/db.ts reads its address when first imported, which happens in beforeAll.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dk-discussions-"));
process.env.EDITS_DATABASE_URL = `file:${dir}/edits.sqlite`;

let live: typeof import("@/lib/content/live");
let revisions: typeof import("@/lib/revisions");
let pageDoc: typeof import("@/lib/doc/page-doc");

beforeAll(async () => {
  live = await import("@/lib/content/live");
  revisions = await import("@/lib/revisions");
  pageDoc = await import("@/lib/doc/page-doc");
});

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

function discussion(title: string, text: string | null): PageDoc {
  const doc = pageDoc.newDoc("article", `Diskusjon:${title}`);
  if (text) doc.sections[0].blocks.push({ type: "paragraph", content: [{ t: "text", v: text }] } as PageDoc["sections"][number]["blocks"][number]);
  return doc;
}

describe("getLiveDiscussions", () => {
  it("lists the old wiki's discussions, newest first, with the page they are about", async () => {
    const list = await live.getLiveDiscussions();
    expect(list.length).toBeGreaterThan(40);
    const dates = list.map((item) => item.updatedAt ?? "");
    expect(dates).toEqual([...dates].sort().reverse());
    const bandak = list.find((item) => item.slug === "Diskusjon:Bandak");
    expect(bandak).toMatchObject({ title: "Bandak", about: "wreck" });
    expect(bandak?.excerpt).toContain("Posisjonen på kartet");
  });

  it("adds a discussion started here, and drops one emptied here", async () => {
    await revisions.saveRevision({ slug: "Diskusjon:Alverstraumen", doc: discussion("Alverstraumen", "Er det strøm her på ettermiddagen?"), comment: null, parentId: null });
    await revisions.saveRevision({ slug: "Diskusjon:Bandak", doc: discussion("Bandak", null), comment: null, parentId: null });
    const list = await live.getLiveDiscussions();
    expect(list[0]).toMatchObject({ slug: "Diskusjon:Alverstraumen", title: "Alverstraumen", excerpt: "Er det strøm her på ettermiddagen?" });
    expect(list.some((item) => item.slug === "Diskusjon:Bandak")).toBe(false);
  });
});
