"use client";

import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/utils";

type Comment = { id: number; author: string | null; body: string; createdAt: string; mine: boolean };

const MAX_BODY = 2000;
const when = new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Oslo" });

/** Comments on a place: read by everyone, written by anyone, deleted by their writer. */
export function Comments({ slug }: { slug: string }) {
  const url = `/api/pages/${encodeURIComponent(slug)}/kommentarer`;
  const ids = { author: useId(), body: useId(), trap: useId() };
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [author, setAuthor] = useState("");
  const [body, setBody] = useState("");
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch(url)
      .then((response) => (response.ok ? (response.json() as Promise<{ comments: Comment[] }>) : { comments: [] }))
      .then((data) => live && setComments(data.comments))
      .catch(() => live && setComments([]));
    return () => {
      live = false;
    };
  }, [url]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (body.trim().length < 2) return setError("Skriv en kommentar.");
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ author, body, website: trap }) });
      const data = (await response.json()) as { comment?: Comment; error?: string };
      if (!response.ok || !data.comment) throw new Error(data.error ?? "Kunne ikke sende kommentaren.");
      setComments((current) => [...(current ?? []), data.comment!]);
      setBody("");
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Kunne ikke sende kommentaren.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    const response = await fetch(`${url}?id=${id}`, { method: "DELETE" });
    if (response.ok) setComments((current) => (current ?? []).filter((comment) => comment.id !== id));
    else setError(((await response.json().catch(() => ({}))) as { error?: string }).error ?? "Kunne ikke slette kommentaren.");
  };

  return (
    <section aria-labelledby="kommentarer">
      <h2 id="kommentarer" className="scroll-mt-20 font-display text-2xl font-bold tracking-tight text-ink">
        Kommentarer{comments && comments.length > 0 ? <span className="ml-2 text-base font-semibold text-muted-foreground tabular">{comments.length}</span> : null}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Ferske erfaringer: sikt, forhold, endringer på stedet. Varig informasjon hører hjemme i teksten over (trykk Rediger).</p>

      {comments === null ? (
        <p className="mt-4 text-sm text-muted-foreground">Henter kommentarer …</p>
      ) : comments.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Ingen kommentarer ennå.</p>
      ) : (
        <ol className="mt-4 divide-y divide-border border-y border-border">
          {comments.map((comment) => (
            <li key={comment.id} className="py-3">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-semibold text-ink">{comment.author ?? "Anonym"}</span>
                <time dateTime={comment.createdAt} className="text-xs text-muted-foreground tabular">
                  {when.format(new Date(comment.createdAt))}
                </time>
                {comment.mine ? (
                  <button type="button" onClick={() => remove(comment.id)} className="ml-auto text-xs font-semibold text-danger-ink hover:underline">
                    Slett
                  </button>
                ) : null}
              </p>
              <p className="mt-1 whitespace-pre-line break-words text-[15px] leading-7">{comment.body}</p>
            </li>
          ))}
        </ol>
      )}

      <form onSubmit={send} className="mt-5 grid gap-3 rounded-xl border border-border bg-card p-4">
        <div className="grid gap-1">
          <label htmlFor={ids.body} className="text-sm font-semibold text-ink">
            Skriv en kommentar
          </label>
          <textarea
            id={ids.body}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={3}
            maxLength={MAX_BODY}
            placeholder="Dykket her i går: 8 m sikt, mye sei ved kanten."
            className="resize-y rounded-lg border border-border bg-background p-3 text-[15px] focus:border-ring focus:outline-none"
          />
          {body.length > MAX_BODY - 200 ? <p className="text-right text-xs text-muted-foreground tabular">{MAX_BODY - body.length} tegn igjen</p> : null}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid min-w-0 flex-1 gap-1">
            <label htmlFor={ids.author} className="text-xs font-semibold text-muted-foreground">
              Navn (valgfritt)
            </label>
            <input
              id={ids.author}
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              maxLength={60}
              autoComplete="nickname"
              className="h-10 rounded-lg border border-border bg-background px-3 text-sm focus:border-ring focus:outline-none"
            />
          </div>
          <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
            <label htmlFor={ids.trap}>Ikke fyll ut</label>
            <input id={ids.trap} tabIndex={-1} autoComplete="off" value={trap} onChange={(event) => setTrap(event.target.value)} />
          </div>
          <button type="submit" disabled={busy} className={cn("h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50")}>
            {busy ? "Sender …" : "Send"}
          </button>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-danger-ink">
            {error}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">Kommentarer vises for alle. Du kan slette dine egne fra denne nettleseren.</p>
      </form>
    </section>
  );
}
