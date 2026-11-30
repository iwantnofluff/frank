"use client";

import { useUpdateConcept, useWriteUpIdeas, type ConceptRow } from "@/hooks/use-concepts";
import { DOWN_TAGS } from "@/lib/concepts";
import { formatById } from "@/lib/formats";
import { errorMessage } from "@/lib/errors";

// An idea before it's written up (phase179, decided directly): its day,
// format, a short title and the idea, with the chain it's built through.
// OK queues it for Write Up OK'd; Save for Later puts it in my folder
// (phase182, in place of Hold); Dismiss drops it, with reasons if you like
// (they count as a thumbs down for learning), and More Ideas replaces it.
// In a folder: Write Up on its own, and Unsave for its owner or an Owner or
// Admin.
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
  const set = (change: Parameters<typeof update.mutate>[0]["change"]) => update.mutate({ concept: c, change });
  const day = c.slot_date ? new Date(`${c.slot_date}T00:00:00Z`) : null;
  const by = c.decided_by ? (c.names[c.decided_by] ?? null) : null;
  const when = `${day ? day.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "No date"}${c.slot_time ? ` · ${c.slot_time}` : ""}${c.format ? ` · ${formatById(c.format)?.label ?? c.format}` : ""}`;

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
  return (
    <article className={`concept-card idea-card ${c.state}`} aria-label={c.title}>
      <div className="concept-top">
        <span className="concept-when">{when}</span>
        {c.state === "ok" && !inFolder && <span className="tag green">OK&rsquo;d</span>}
      </div>
      <h3>{c.title}</h3>
      {c.chain.angle && <p className="idea-angle">{c.chain.angle}</p>}
      {by && c.state === "ok" && !inFolder && <p className="concept-by">OK&rsquo;d by {by}</p>}
      <div className="concept-chain">
        {chain
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <span key={k}>
              <b>{k}</b> {v}
            </span>
          ))}
      </div>
      {inFolder ? (
        <div className="idea-acts" role="group" aria-label={`Decide on ${c.title}`}>
          <button type="button" className="btn primary sm" disabled={writeUp.isPending} onClick={() => writeUp.mutate([c.id])}>
            {writeUp.isPending ? "Writing it up…" : "Write Up"}
          </button>
          {canUnsave && (
            <button type="button" className="btn sm" disabled={update.isPending} onClick={() => set({ save: false })}>
              Unsave
            </button>
          )}
        </div>
      ) : (
        <div className="idea-acts" role="group" aria-label={`Decide on ${c.title}`}>
          <button type="button" className="btn sm" aria-pressed={c.state === "ok"} onClick={() => set({ state: c.state === "ok" ? "idea" : "ok" })}>
            OK
          </button>
          <button type="button" className="btn sm" onClick={() => set({ save: true, state: "idea" })}>
            Save for Later
          </button>
          <button type="button" className="btn sm" onClick={() => set({ state: "dismissed", rating: -1 })}>
            Dismiss
          </button>
        </div>
      )}
      {writeUp.error && <p className="autherr">{errorMessage(writeUp.error, "Couldn't write it up")}</p>}
      {update.error && <p className="autherr">{errorMessage(update.error, "Couldn't save that")}</p>}
    </article>
  );
}
