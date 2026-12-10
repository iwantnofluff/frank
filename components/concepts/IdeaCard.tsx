"use client";

import { useState } from "react";
import { useUpdateConcept, useWriteUpIdeas, useWritingIdeas, type ConceptRow } from "@/hooks/use-concepts";
import { DOWN_TAGS } from "@/lib/concepts";
import { conceptWhen } from "./ConceptCard";
import { errorMessage } from "@/lib/errors";
import { AiErrorText } from "@/components/ai/AiErrorText";

// An idea before it's written up (phase179, decided directly): its day,
// format, a short title and the idea, the chain it's built through folded
// behind Why This (decided directly, 5 Dec 2026: the cards stay short).
// The tick is the shared OK, for writing several up together; Write Up does
// this one now (ticking it first, as the writer takes only ticked or saved
// ideas); Save puts it in my folder (phase182); Dismiss drops it, with
// reasons if you like (they count as a thumbs down for learning), and More
// Ideas replaces it. In a folder: Write Up, and Unsave for its owner or an
// Owner or Admin.
export function IdeaCard({
  idea: c,
  projectId,
  inFolder = false,
  canUnsave = false,
}: {
  idea: ConceptRow;
  projectId: string;
  inFolder?: boolean;
  canUnsave?: boolean;
}) {
  const update = useUpdateConcept(projectId);
  const writeUp = useWriteUpIdeas(projectId);
  // Being written up, by this card's Write Up or Write Up Ticked: nothing
  // on it to press meanwhile.
  const writing = useWritingIdeas(projectId).has(c.id);
  const busy = writing || update.isPending;
  const set = (change: Parameters<typeof update.mutate>[0]["change"]) => update.mutate({ concept: c, change });
  const by = c.decided_by ? (c.names[c.decided_by] ?? null) : null;
  const when = conceptWhen(c);
  // Ticked at once, then as saved.
  const [tickNow, setTickNow] = useState<boolean | null>(null);
  const ticked = (tickNow ?? c.state === "ok") && !inFolder;
  const writeNow = async () => {
    if (!inFolder && c.state !== "ok") {
      try {
        await update.mutateAsync({ concept: c, change: { state: "ok" } });
      } catch {
        // Shown under the card (update.error).
        return;
      }
    }
    writeUp.mutate([c.id]);
  };

  if (c.state === "dismissed") {
    return (
      <div className="idea-dismissed" aria-label={`${c.title}, dismissed`}>
        <span className="idea-dismissed-t">
          <b>{c.title}</b> <span className="concept-when">{when}</span>
          {by && <span className="concept-by"> · dismissed by {by}</span>}
        </span>
        <div className="concept-tags" role="group" aria-label="Why not">
          {DOWN_TAGS.map((t) => (
            <button
              key={t}
              type="button"
              className="chip"
              aria-pressed={c.tags.includes(t)}
              onClick={() => set({ tags: c.tags.includes(t) ? c.tags.filter((x) => x !== t) : [...c.tags, t] })}
            >
              {t}
            </button>
          ))}
        </div>
        <button type="button" className="btn sm" onClick={() => set({ state: "idea", rating: null, tags: [] })}>
          Undo
        </button>
      </div>
    );
  }

  const chain: [string, string | undefined | null][] = [
    ["Feature", c.chain.feature],
    ["WIIFM", c.chain.wiifm],
    ["Lever", c.chain.levers?.join(" + ")],
    ["Funnel", c.chain.funnel],
    ["Date", c.chain.dateHook],
  ];
  const why = chain.filter(([, v]) => v);
  return (
    <article className={`idea-card${ticked ? " ticked" : ""}`} aria-label={c.title}>
      <div className="idea-top">
        {!inFolder && (
          <input
            type="checkbox"
            aria-label={`Tick ${c.title}`}
            checked={ticked}
            disabled={writing}
            onChange={(e) => {
              setTickNow(e.target.checked);
              update.mutate({ concept: c, change: { state: e.target.checked ? "ok" : "idea" } }, { onSettled: () => setTickNow(null) });
            }}
          />
        )}
        <span className="concept-when">{when}</span>
      </div>
      <h3>{c.title}</h3>
      {c.chain.angle && <p className="idea-angle">{c.chain.angle}</p>}
      {ticked && by && <p className="concept-by">Ticked by {by}</p>}
      {why.length > 0 && (
        <details className="idea-why">
          <summary>Why This</summary>
          <div className="concept-chain">
            {why.map(([k, v]) => (
              <span key={k}>
                <b>{k}</b> {v}
              </span>
            ))}
          </div>
        </details>
      )}
      <div className="idea-acts" role="group" aria-label={`Decide on ${c.title}`}>
        <button type="button" className="btn primary sm" disabled={busy} onClick={() => void writeNow()}>
          {writing ? "Writing it up…" : "Write Up"}
        </button>
        {inFolder ? (
          canUnsave && (
            <button type="button" className="btn sm" disabled={busy} title="Put it back in Ideas" onClick={() => set({ save: false })}>
              Unsave
            </button>
          )
        ) : (
          <>
            <button
              type="button"
              className="btn sm"
              disabled={busy}
              title="Set it aside for later, in your folder on Saved"
              onClick={() => set({ save: true, state: "idea" })}
            >
              Save
            </button>
            <button type="button" className="btn sm" disabled={busy} onClick={() => set({ state: "dismissed", rating: -1 })}>
              Dismiss
            </button>
          </>
        )}
      </div>
      {writeUp.error && <p className="autherr"><AiErrorText text={errorMessage(writeUp.error, "Couldn't write it up")} /></p>}
      {update.error && <p className="autherr">{errorMessage(update.error, "Couldn't save that")}</p>}
    </article>
  );
}
