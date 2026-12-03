"use client";

import { ThumbsDown, ThumbsUp } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

type Votes = { up: number; down: number; mine: -1 | 0 | 1 };

/** Thumbs up or down for a place: one vote per browser, which can be changed or taken back. */
export function VoteButtons({ slug }: { slug: string }) {
  const url = `/api/pages/${encodeURIComponent(slug)}/stemmer`;
  const [votes, setVotes] = useState<Votes | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch(url)
      .then((response) => (response.ok ? (response.json() as Promise<Votes>) : null))
      .then((data) => live && data && setVotes(data))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [url]);

  const vote = async (value: 1 | -1) => {
    if (!votes) return;
    const next = votes.mine === value ? 0 : value;
    const before = votes;
    // Show the change at once; put it back if the server says no.
    setVotes({
      up: votes.up - (votes.mine === 1 ? 1 : 0) + (next === 1 ? 1 : 0),
      down: votes.down - (votes.mine === -1 ? 1 : 0) + (next === -1 ? 1 : 0),
      mine: next,
    });
    setError(null);
    try {
      const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ value: next }) });
      const data = (await response.json()) as Votes & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Kunne ikke stemme.");
      setVotes(data);
    } catch (problem) {
      setVotes(before);
      setError(problem instanceof Error ? problem.message : "Kunne ikke stemme.");
    }
  };

  const button = (value: 1 | -1) => {
    const active = votes?.mine === value;
    const Icon = value === 1 ? ThumbsUp : ThumbsDown;
    const count = value === 1 ? votes?.up : votes?.down;
    return (
      <button
        type="button"
        onClick={() => vote(value)}
        disabled={!votes}
        aria-pressed={active}
        aria-label={value === 1 ? `Anbefal stedet (${count ?? 0} har anbefalt)` : `Ikke anbefal stedet (${count ?? 0} anbefaler ikke)`}
        title={value === 1 ? "Anbefal" : "Anbefaler ikke"}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 px-3 text-sm font-semibold transition-colors disabled:opacity-60",
          active ? (value === 1 ? "bg-ink text-white" : "bg-danger-ink text-white") : "text-ink hover:bg-muted"
        )}
      >
        <Icon className="size-4" aria-hidden />
        <span className="tabular">{count ?? "–"}</span>
      </button>
    );
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="inline-flex divide-x divide-border overflow-hidden rounded-lg border border-border bg-card" role="group" aria-label="Stem på stedet">
        {button(1)}
        {button(-1)}
      </div>
      {error ? (
        <p role="alert" className="max-w-[16rem] text-right text-xs text-danger-ink">
          {error}
        </p>
      ) : null}
    </div>
  );
}
