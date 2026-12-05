import { describe, expect, it } from "vitest";
import { MAX_FEEDBACK_BODY, feedbackPage, parseFeedback } from "@/lib/feedback";
import { formatPagePath } from "@/lib/format";

const valid = { body: "Feil dybde på Breidablikk.", email: "", page: "/wiki/Breidablikk", website: "" };

describe("parseFeedback", () => {
  it("takes a message with the page it came from", () => {
    expect(parseFeedback(valid)).toEqual({ feedback: { body: "Feil dybde på Breidablikk.", email: null, page: "/wiki/Breidablikk" } });
  });

  it("needs a message", () => {
    expect(parseFeedback({ ...valid, body: "  " })).toEqual({ error: "Skriv en melding." });
    expect(parseFeedback({ ...valid, body: 12 })).toEqual({ error: "Skriv en melding." });
    expect(parseFeedback(null)).toEqual({ error: "Skriv en melding." });
  });

  it("refuses a message over the limit, after trimming", () => {
    expect(parseFeedback({ ...valid, body: "x".repeat(MAX_FEEDBACK_BODY + 1) })).toEqual({ error: `Meldingen er for lang (høyst ${MAX_FEEDBACK_BODY} tegn).` });
    expect(parseFeedback({ ...valid, body: ` ${"x".repeat(MAX_FEEDBACK_BODY)}\n` })).toHaveProperty("feedback");
  });

  it("refuses anything in the honeypot", () => {
    expect(parseFeedback({ ...valid, website: "https://spam.example" })).toEqual({ error: "Ugyldig forespørsel." });
  });

  it("keeps an e-mail address that looks like one, and nothing that would change a mailto: link", () => {
    const email = (value: unknown) => {
      const result = parseFeedback({ ...valid, email: value });
      return "feedback" in result ? result.feedback.email : result.error;
    };
    expect(email(" ola.nordmann+dykk@eksempel.no ")).toBe("ola.nordmann+dykk@eksempel.no");
    expect(email("kari@sub.eksempel.co.uk")).toBe("kari@sub.eksempel.co.uk");
    expect(email(undefined)).toBeNull();
    expect(email("")).toBeNull();
    for (const bad of ["ola", "ola@", "ola@eksempel", "ola@eksempel.", "ola nordmann@eksempel.no", "a@b.no?subject=x", "a@b.no&cc=c@d.no", `${"a".repeat(250)}@b.no`, 42]) {
      expect(email(bad)).toBe("E-postadressen ser ikke riktig ut.");
    }
  });
});

describe("feedbackPage", () => {
  it("keeps a path on this site, as the footer link sends it", () => {
    expect(feedbackPage("/wiki/M%C3%B8llesteinvraket")).toBe("/wiki/M%C3%B8llesteinvraket");
    expect(feedbackPage("/")).toBe("/");
    expect(feedbackPage("/oversikt?type=vrak")).toBe("/oversikt?type=vrak");
  });

  it("drops anything that is not a path here", () => {
    for (const bad of ["https://evil.example/", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/wiki/a b", "/wiki/\u0000", `/${"a".repeat(300)}`, 7, null, undefined]) {
      expect(feedbackPage(bad)).toBeNull();
    }
  });

  it("drops the form itself and the not-found route", () => {
    expect(feedbackPage("/tilbakemelding")).toBeNull();
    expect(feedbackPage("/tilbakemelding?fra=/om")).toBeNull();
    expect(feedbackPage("/_not-found")).toBeNull();
  });
});

describe("formatPagePath", () => {
  it("names wiki pages by their title and the front page as the map", () => {
    expect(formatPagePath("/wiki/M%C3%B8llesteinvraket")).toBe("Møllesteinvraket");
    expect(formatPagePath("/wiki/Vannledningen_i_Omsundet")).toBe("Vannledningen i Omsundet");
    expect(formatPagePath("/")).toBe("Kartet");
    expect(formatPagePath("/om")).toBe("/om");
    expect(formatPagePath("/wiki/%E0")).toBe("%E0");
  });
});
