import { describe, expect, it } from "vitest";
import { cleanComment } from "../scripts/wiki/lib/edit-comment";

describe("cleanComment", () => {
  it("turns wikitext summaries into plain text without IP addresses", () => {
    expect(cleanComment("/* Oppdatering fra webmaster (25.07.2023) */")).toBe("Oppdatering fra webmaster (25.07.2023)");
    expect(cleanComment("/* Dykket */ la til dybde")).toBe("Dykket: la til dybde");
    expect(cleanComment("Robot: Legger til kategorien [[:Category:Vestlandet|Vestlandet]]")).toBe("Robot: Legger til kategorien Vestlandet");
    expect(cleanComment("[[Hulvika]] flyttet til [[Hulvik]]:&#32;Skrivefeil")).toBe("Hulvika flyttet til Hulvik: Skrivefeil");
    expect(cleanComment("Tilbakestilte endring av [[Special:Contributions/203.0.113.36|203.0.113.36]] ([[User talk:203.0.113.36|diskusjon]])")).toBe(
      "Tilbakestilte endring av anonym (diskusjon)"
    );
    expect(cleanComment("Endret av 2001:db8::1 kl. 10:30:00")).toBe("Endret av anonym kl. 10:30:00");
    expect(cleanComment("Ny side: {{Infoboks dykkested | navn = Vannledningen }} thumb|right")).toBe("Ny side");
    expect(cleanComment("Ny side: Usikker om denne fortsatt eksisterer.")).toBe("Ny side: Usikker om denne fortsatt eksisterer.");
    expect(cleanComment("")).toBeNull();
  });
});
