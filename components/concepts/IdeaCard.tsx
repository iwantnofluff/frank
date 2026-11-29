"use client";

import { useUpdateConcept, type ConceptRow } from "@/hooks/use-concepts";
import { DOWN_TAGS } from "@/lib/concepts";
import { formatById } from "@/lib/formats";
import { errorMessage } from "@/lib/errors";

// An idea before it's a concept (phase179, decided directly): its day,
// format, a short title and the idea, with the chain it's built through.
// OK queues it for Write Up OK'd; Hold parks it for later; Dismiss drops it,
// with reasons if you like (they count as a thumbs down for learning), and
// More Ideas replaces it. Each can be undone until it's written up.
export function IdeaCard({ idea: c, projectId }: { idea: ConceptRow; projectId: string }) {
  const update = useUpdateConcept(projectId);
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
        {c.state === "ok" && <span className="tag green">OK&rsquo;d</span>}
        {c.state === "held" && <span className="tag amber">Held</span>}
      </div>
      <h3>{c.title}</h3>
      {c.chain.angle && <p className="idea-angle">{c.chain.angle}</p>}
      {by && (c.state === "ok" || c.state === "held") && (
        <p className="concept-by">
          {c.state === "ok" ? "OK’d" : "Held"} by {by}
        </p>
      )}
      <div className="concept-chain">
        {chain
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <span key={k}>
              <b>{k}</b> {v}
            </span>
          ))}
      </div>
      <div className="idea-acts" role="group" aria-label={`Decide on ${c.title}`}>
        <button type="button" className="btn sm" aria-pressed={c.state === "ok"} onClick={() => set({ state: c.state === "ok" ? "idea" : "ok" })}>
          OK
        </button>
        <button type="button" className="btn sm" aria-pressed={c.state === "held"} onClick={() => set({ state: c.state === "held" ? "idea" : "held" })}>
          Hold
        </button>
        <button type="button" className="btn sm" onClick={() => set({ state: "dismissed", rating: -1 })}>
          Dismiss
        </button>
      </div>
      {update.error && <p className="autherr">{errorMessage(update.error, "Couldn't save that")}</p>}
    </article>
  );
}
