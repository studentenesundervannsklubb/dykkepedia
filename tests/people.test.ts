import { describe, expect, it } from "vitest";
import { personFromWiki, profileSlug } from "../scripts/wiki/lib/people";

describe("personFromWiki", () => {
  it("treats imported names as the same person", () => {
    expect(personFromWiki(">MD")).toEqual({ name: "MD", slug: "Bruker:MD" });
    expect(personFromWiki("MD")).toEqual(personFromWiki(">MD"));
    expect(personFromWiki(">Bjørn Arve")).toEqual({ name: "Bjørn Arve", slug: "Bruker:Bjørn_Arve" });
  });

  it("never yields an IP address, a system account or a spam account", () => {
    for (const raw of ["192.0.2.6", ">198.51.100.16", "2001:db8::1", "::1", "fe80::a:b", "Maintenance script", "MediaWiki default", ">Amalie95", "YeriAIStudio", "", null]) {
      expect(personFromWiki(raw)).toBeNull();
    }
  });

  it("makes profile slugs like page slugs", () => {
    expect(profileSlug("Arvid Wam Solvang")).toBe("Bruker:Arvid_Wam_Solvang");
  });
});
