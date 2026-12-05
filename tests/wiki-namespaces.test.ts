import { describe, expect, it } from "vitest";
import { indexArchive } from "@/lib/content/archive";
import { resolveInNamespace } from "@/lib/content/namespaces";
import { mainOfTalk, nameKey, splitNamespace, talkSlug, userKey, wikiHref } from "@/lib/wiki-namespaces";

describe("splitNamespace", () => {
  it("reads the old wiki's spellings of each namespace", () => {
    expect(splitNamespace("Diskusjon:Katja")).toEqual({ ns: "talk", rest: "Katja" });
    expect(splitNamespace("Talk:Katja")).toEqual({ ns: "talk", rest: "Katja" });
    expect(splitNamespace("Diskusjon%3AKatja")).toEqual({ ns: "talk", rest: "Katja" });
    expect(splitNamespace(":bruker:HenningS")).toEqual({ ns: "profile", rest: "HenningS" });
    expect(splitNamespace("User:MD")).toEqual({ ns: "profile", rest: "MD" });
    expect(splitNamespace("Dykkepedia.com:Om")).toEqual({ ns: "project", rest: "Om" });
    expect(splitNamespace("Project:Om")).toEqual({ ns: "project", rest: "Om" });
  });

  it("leaves main pages and bare prefixes alone", () => {
    expect(splitNamespace("Katja")).toBeNull();
    expect(splitNamespace("Bruker:")).toBeNull();
    expect(splitNamespace("Brukerdiskusjon:MD")).toBeNull();
  });
});

describe("names", () => {
  it("compares user names on the first letter only, as MediaWiki does", () => {
    expect(userKey("wiggoE")).toBe("WiggoE");
    expect(userKey("Wiggo_E")).toBe("Wiggo E");
    expect(userKey("WiggoE")).not.toBe(userKey("Wiggoe"));
  });

  it("compares page titles in any case, with spaces or underscores", () => {
    expect(nameKey("Junker_52_(Hommelvika)")).toBe(nameKey("junker 52 (hommelvika)"));
  });

  it("pairs a discussion with its page", () => {
    expect(talkSlug("Ofotfjorden/Narvik_havn")).toBe("Diskusjon:Ofotfjorden/Narvik_havn");
    expect(mainOfTalk("Diskusjon:Ofotfjorden/Narvik_havn")).toBe("Ofotfjorden/Narvik_havn");
    expect(mainOfTalk("Katja")).toBeNull();
  });

  it("keeps the namespace colon readable and everything else encoded", () => {
    expect(wikiHref("Diskusjon:Ofotfjorden/Narvik_havn")).toBe("/wiki/Diskusjon:Ofotfjorden%2FNarvik_havn");
    expect(wikiHref("Blohm_&_Voss_BV_138")).toBe("/wiki/Blohm_%26_Voss_BV_138");
  });
});

describe("resolveInNamespace", () => {
  const index = indexArchive({
    talkSlugs: ["Diskusjon:Katja", "Diskusjon:Asia"],
    talkRedirects: { "Diskusjon:Junkeren_i_Hommelvika": "Diskusjon:Junker_52_(Hommelvika)" },
    profileSlugs: ["Bruker:WiggoE", "Bruker:Wiggoe", "Bruker:HenningS"],
    projectSlugs: ["Dykkepedia:Om", "Dykkepedia:Dykkepedia_Team"],
  });
  const mains: Record<string, string> = { katja: "Katja", "skarvbergvraket": "Skarvbergvraket", forside: "Forside" };
  const mainSlug = (name: string) => mains[nameKey(name)] ?? null;
  const resolve = (target: string) => resolveInNamespace(target, index, mainSlug);

  it("finds profiles by user name and never makes one up", () => {
    expect(resolve("User:henningS")).toBe("Bruker:HenningS");
    expect(resolve("Bruker:WiggoE")).toBe("Bruker:WiggoE");
    expect(resolve("Bruker:Wiggoe")).toBe("Bruker:Wiggoe");
    expect(resolve("Bruker:Ukjent")).toBeNull();
    expect(resolve("Bruker:198.51.100.27")).toBeNull();
  });

  it("finds the four project pages under any old spelling", () => {
    expect(resolve("Dykkepedia.com:dykkepedia team")).toBe("Dykkepedia:Dykkepedia_Team");
    expect(resolve("Dykkepedia:Sandbox")).toBeNull();
  });

  it("gives every main page a discussion, archived or empty, except the front page", () => {
    expect(resolve("Diskusjon:katja")).toBe("Diskusjon:Katja");
    expect(resolve("Talk:Asia")).toBe("Diskusjon:Asia");
    expect(resolve("Diskusjon:Skarvbergvraket")).toBe("Diskusjon:Skarvbergvraket");
    expect(resolve("Diskusjon:Junkeren_i_Hommelvika")).toBe("Diskusjon:Junker_52_(Hommelvika)");
    expect(resolve("Diskusjon:Forside")).toBeNull();
    expect(resolve("Diskusjon:Finnes ikke")).toBeNull();
  });

  it("leaves main pages to the main resolver", () => {
    expect(resolve("Katja")).toBeUndefined();
  });
});
