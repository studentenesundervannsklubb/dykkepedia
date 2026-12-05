/**
 * Feedback to the people who run the site, from the «Gi tilbakemelding»
 * form (a popover from the floating button and the footer link, or the page
 * `/tilbakemelding` without script). A message, an optional
 * e-mail address for a reply, and the page it was sent from. Only the owner
 * sees it (`/moderering`), and marks it handled; the site sends no e-mail.
 */
import { cleanText } from "@/lib/community";
import { db } from "@/lib/db";

export const MAX_FEEDBACK_BODY = 3000;
export const MAX_FEEDBACK_EMAIL = 254;
const MAX_PAGE = 300;

export type FeedbackInput = { body: string; email: string | null; page: string | null };
export type ModeratedFeedback = FeedbackInput & { id: number; createdAt: string; handled: boolean };

/**
 * A path on this site, as the feedback links send it, or null. The value ends
 * up as a link on the owner's page, so anything else (another site, `//host`,
 * `javascript:`, spaces or control characters) is dropped rather than kept.
 * The form itself is not a page to give feedback on.
 */
export function feedbackPage(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.trim();
  if (path.length > MAX_PAGE || !/^\/(?![/\\])[^\s\\\u0000-\u001f\u007f]*$/.test(path)) return null;
  const route = path.split(/[?#]/)[0];
  return route === "/tilbakemelding" || route === "/_not-found" ? null : path;
}

/** Loose: something@something.something, with nothing that would change a mailto: link. */
function cleanEmail(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return undefined;
  const email = value.trim();
  if (email === "") return null;
  return email.length <= MAX_FEEDBACK_EMAIL && /^[^\s@?&#/\\<>"]+@[^\s@?&#/\\<>"]+\.[^\s@?&#/\\<>".]+$/.test(email) ? email : undefined;
}

/** Checks a submitted form. `website` is the honeypot: people never see it, so anything in it is a robot. */
export function parseFeedback(input: unknown): { feedback: FeedbackInput } | { error: string } {
  if (typeof input !== "object" || input === null) return { error: "Skriv en melding." };
  const { body, email, page, website } = input as Record<string, unknown>;
  if (typeof website === "string" && website !== "") return { error: "Ugyldig forespørsel." };
  if (typeof body !== "string") return { error: "Skriv en melding." };
  const text = cleanText(body, MAX_FEEDBACK_BODY + 1);
  if (text.length < 2) return { error: "Skriv en melding." };
  if (text.length > MAX_FEEDBACK_BODY) return { error: `Meldingen er for lang (høyst ${MAX_FEEDBACK_BODY} tegn).` };
  const address = cleanEmail(email);
  if (address === undefined) return { error: "E-postadressen ser ikke riktig ut." };
  return { feedback: { body: text, email: address, page: feedbackPage(page) } };
}

export async function addFeedback(voter: string, feedback: FeedbackInput): Promise<number> {
  const result = await (await db()).execute({
    sql: "insert into feedback (body, email, page, voter, created_at) values (?, ?, ?, ?, ?)",
    args: [feedback.body, feedback.email, feedback.page, voter, new Date().toISOString()],
  });
  return Number(result.lastInsertRowid);
}

/** Newest first. */
export async function recentFeedback(limit = 200): Promise<ModeratedFeedback[]> {
  const result = await (await db()).execute({ sql: "select id, body, email, page, created_at, handled from feedback order by id desc limit ?", args: [limit] });
  return result.rows.map((row) => ({
    id: Number(row.id),
    body: String(row.body),
    email: (row.email as string | null) ?? null,
    page: (row.page as string | null) ?? null,
    createdAt: String(row.created_at),
    handled: Number(row.handled) === 1,
  }));
}

export async function setFeedbackHandled(id: number, handled: boolean): Promise<boolean> {
  const result = await (await db()).execute({ sql: "update feedback set handled = ? where id = ?", args: [handled ? 1 : 0, id] });
  return result.rowsAffected > 0;
}
