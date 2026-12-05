"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { FeedbackModeration } from "@/components/community/feedback-moderation";
import { cn } from "@/lib/utils";

type Comment = { id: number; slug: string; author: string | null; body: string; createdAt: string; hidden: boolean };

const KEY = "dk_moderation";
const when = new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Oslo" });

/** For the owner: the newest comments, each of which can be hidden or shown again. The key is kept for this tab only. */
export function Moderation() {
  const id = useId();
  const [token, setToken] = useState("");
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async (key: string) => {
    setError(null);
    const response = await fetch("/api/moderering", { headers: { "x-moderation-token": key } });
    const data = (await response.json().catch(() => ({}))) as { comments?: Comment[]; error?: string };
    if (!response.ok || !data.comments) {
      sessionStorage.removeItem(KEY);
      setComments(null);
      return setError(data.error ?? "Kunne ikke hente kommentarene.");
    }
    sessionStorage.setItem(KEY, key);
    setComments(data.comments);
  };

  useEffect(() => {
    const saved = sessionStorage.getItem(KEY);
    if (saved) void load(saved);
  }, []);

  const toggle = async (comment: Comment) => {
    const key = sessionStorage.getItem(KEY) ?? "";
    const response = await fetch("/api/moderering", {
      method: "POST",
      headers: { "content-type": "application/json", "x-moderation-token": key },
      body: JSON.stringify({ id: comment.id, hidden: !comment.hidden }),
    });
    if (response.ok) setComments((current) => (current ?? []).map((item) => (item.id === comment.id ? { ...item, hidden: !comment.hidden } : item)));
    else setError(((await response.json().catch(() => ({}))) as { error?: string }).error ?? "Kunne ikke endre kommentaren.");
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 sm:px-6">
      <h1 className="font-display text-3xl font-bold tracking-tight text-ink">Moderering</h1>
      {comments !== null ? <FeedbackModeration /> : null}
      {comments !== null ? <h2 className="mt-10 font-display text-2xl font-bold tracking-tight text-ink">Kommentarer</h2> : null}
      <p className="mt-2 text-sm text-muted-foreground">De nyeste kommentarene. Skjulte kommentarer vises ikke på sidene, men kan vises igjen.</p>

      {comments === null ? (
        <form
          className="mt-6 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void load(token);
          }}
        >
          <div className="grid min-w-0 flex-1 gap-1">
            <label htmlFor={id} className="text-sm font-semibold text-ink">
              Nøkkel
            </label>
            <input id={id} type="password" value={token} onChange={(event) => setToken(event.target.value)} autoComplete="current-password" className="h-10 rounded-lg border border-border bg-card px-3 text-sm focus:border-ring focus:outline-none" />
          </div>
          <button type="submit" className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
            Åpne
          </button>
        </form>
      ) : comments.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">Ingen kommentarer ennå.</p>
      ) : (
        <ol className="mt-6 divide-y divide-border border-y border-border">
          {comments.map((comment) => (
            <li key={comment.id} className={cn("py-3", comment.hidden && "opacity-60")}>
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <Link href={`/wiki/${encodeURIComponent(comment.slug)}#kommentarer`} className="font-semibold text-link underline">
                  {comment.slug.replaceAll("_", " ")}
                </Link>
                <span className="text-ink">{comment.author ?? "Anonym"}</span>
                <span className="text-xs text-muted-foreground tabular">{when.format(new Date(comment.createdAt))}</span>
                {comment.hidden ? <span className="rounded bg-muted px-1.5 text-xs font-semibold">Skjult</span> : null}
                <button type="button" onClick={() => toggle(comment)} className="ml-auto h-8 rounded-lg border border-border bg-card px-3 text-xs font-semibold hover:bg-muted">
                  {comment.hidden ? "Vis igjen" : "Skjul"}
                </button>
              </p>
              <p className="mt-1 whitespace-pre-line break-words text-sm leading-6">{comment.body}</p>
            </li>
          ))}
        </ol>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger-ink">
          {error}
        </p>
      ) : null}
    </div>
  );
}
