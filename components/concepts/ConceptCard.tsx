"use client";

import { visualParagraphs } from "@/lib/concept-paragraphs";
import { useState } from "react";
import Link from "next/link";
import { useRegenerateConcept, useUpdateConcept, type ConceptFields, type ConceptRow } from "@/hooks/use-concepts";
import { DOWN_TAGS, UP_TAGS } from "@/lib/concepts";
import { formatById } from "@/lib/formats";
import { errorMessage } from "@/lib/errors";

// Its day, time and format: "Sat 2 Jan · 18:00 · Instagram Post".
export function conceptWhen(c: ConceptRow): string {
  const day = c.slot_date ? new Date(`${c.slot_date}T00:00:00Z`) : null;
  return `${day ? day.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "No date"}${c.slot_time ? ` · ${c.slot_time}` : ""}${c.format ? ` · ${formatById(c.format)?.label ?? c.format}` : ""}`;
}

// A concept, an idea written up (phase176), and reviewing it (phase178,
// the brief): thumbs up or down with one-tap reason tags and a note, none
// required; pick one Text on Image and one caption; edit it in place
// (Frank's version is kept); Regenerate a replacement with that feedback;
// Add to Table makes it a post (decided directly, 5 Dec 2026: on the
// concept, as well as ticking several in the list). Once added, it says so
// and links to the post.
export function ConceptCard({
  concept: c,
  projectId,
  adding = false,
  onAdd,
  inFolder = false,
  canUnsave = false,
}: {
  concept: ConceptRow;
  projectId: string;
  adding?: boolean;
  onAdd?: () => void;
  // In a Saved Ideas folder (phase182): Unsave, for its owner or an Owner
  // or Admin, in place of Save for Later.
  inFolder?: boolean;
  canUnsave?: boolean;
}) {
  const update = useUpdateConcept(projectId);
  const regenerate = useRegenerateConcept(projectId);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const added = !!c.creative_id;
  const score = c.critic.score ?? null;
  const tags = c.rating === -1 ? DOWN_TAGS : c.rating === 1 ? UP_TAGS : [];
  const chain: [string, string | undefined | null][] = [
    ["Feature", c.chain.feature],
    ["WIIFM", c.chain.wiifm],
    ["Bucket", c.chain.bucket],
    ["Lever", c.chain.levers?.join(" + ")],
    ["Funnel", c.chain.funnel],
    ["Date", c.chain.dateHook],
  ];
  const set = (change: Parameters<typeof update.mutate>[0]["change"]) => update.mutate({ concept: c, change });
  // Who did what (phase180).
  const name = (id: string | null) => (id ? (c.names[id] ?? null) : null);
  const people = [
    c.rating && name(c.decided_by) ? `${c.rating === 1 ? "Thumbs up" : "Thumbs down"} from ${name(c.decided_by)}` : null,
    c.edited_at && name(c.edited_by) ? `Edited by ${name(c.edited_by)}` : null,
  ].filter(Boolean);

  return (
    <article className={`concept-card concept-full${added ? " added" : ""}`} aria-label={c.title}>
      <div className="concept-top">
        <span className="concept-pick">
          <span className="concept-label">Concept</span>
          <span className="concept-when">{conceptWhen(c)}</span>
        </span>
        <span className="concept-badges">
          {c.edited_at && <span className="tag blue">Edited</span>}
          {c.regenerated_from && <span className="tag blue">Regenerated</span>}
          {score !== null && (
            <span className={`tag ${c.critic.verdict === "rework" ? "amber" : "green"}`} title="The critic's score">
              {score}/10{c.critic.verdict === "rework" ? " · Rework" : ""}
            </span>
          )}
        </span>
      </div>

      {editing ? (
        <ConceptEditor
          concept={c}
          saving={update.isPending}
          onCancel={() => setEditing(false)}
          onSave={(fields) => update.mutate({ concept: c, change: { fields } }, { onSuccess: () => setEditing(false) })}
        />
      ) : (
        <>
          <h3>{c.title}</h3>
          {c.visual_concept && (
            <div className="concept-part">
              <span className="concept-k">Visual Concept</span>
              {/* Each slide its own paragraph (direct instruction, 7 Dec 2026). */}
              {visualParagraphs(c.visual_concept).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          )}
          <Options label="Text on Image" items={c.text_on_image} picked={c.picked_toi} disabled={added} onPick={(i) => set({ picked_toi: i })} />
          <Options label="Caption" items={c.copy_options} picked={c.picked_copy} disabled={added} onPick={(i) => set({ picked_copy: i })} />
          {c.approach_notes && (
            <div className="concept-part">
              <span className="concept-k">Approach</span>
              <p>{c.approach_notes}</p>
            </div>
          )}
        </>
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
      {(c.chain.claims?.length ?? 0) > 0 && (
        <div className="concept-part">
          <span className="concept-k">Claims</span>
          <ul className="concept-claims">
            {c.chain.claims!.map((cl, i) => (
              <li key={i}>
                {cl.claim} <span className="concept-src">{cl.proof ? `Proof Bank: ${cl.proof.source}` : "Not in the Proof Bank"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {(c.critic.reasoning || (c.critic.flags?.length ?? 0) > 0) && (
        <div className="concept-critic">
          {c.critic.reasoning && <p>{c.critic.reasoning}</p>}
          {c.critic.flags?.map((f, i) => (
            <p className="concept-flag" key={i}>
              {f}
            </p>
          ))}
        </div>
      )}

      {added ? (
        <p className="concept-added">
          In the Table{name(c.added_by) ? `, added by ${name(c.added_by)}` : ""}. <Link href={`/creatives/${c.creative_id}`}>Open the post</Link>
        </p>
      ) : (
        <div className="concept-review">
          {/* What to do with it, on one line (direct instruction, 7 Dec
              2026: never buttons on two lines). */}
          {!editing && (
            <div className="concept-acts-row">
              {onAdd && (
                <button type="button" className="btn primary sm" disabled={adding} onClick={onAdd}>
                  {adding ? "Adding…" : "Add to Table"}
                </button>
              )}
              <button type="button" className="btn sm" onClick={() => setEditing(true)}>
                Edit
              </button>
              {inFolder ? (
                canUnsave && (
                  <button type="button" className="btn sm" disabled={update.isPending} title="Put it back in Concepts" onClick={() => set({ save: false })}>
                    Unsave
                  </button>
                )
              ) : (
                <button
                  type="button"
                  className="btn sm"
                  disabled={update.isPending}
                  title="Set it aside for later, in your folder on Saved"
                  onClick={() => set({ save: true })}
                >
                  Save
                </button>
              )}
            </div>
          )}
          {/* Feedback for Frank, said as such (reported directly, 7 Dec 2026:
              it wasn't clear a note could drive a regenerate): thumbs, their
              reasons and a note, which Regenerate with Feedback writes the
              replacement from. */}
          <section className="concept-feedback" aria-label="Feedback for Frank">
            <div className="concept-feedback-h">
              <b>Feedback for Frank</b>
              <div className="concept-thumbs">
                <button
                  type="button"
                  className="btn sm"
                  aria-pressed={c.rating === 1}
                  aria-label="Thumbs up"
                  onClick={() => set({ rating: c.rating === 1 ? null : 1, tags: [] })}
                >
                  {THUMB}
                </button>
                <button
                  type="button"
                  className="btn sm"
                  aria-pressed={c.rating === -1}
                  aria-label="Thumbs down"
                  onClick={() => set({ rating: c.rating === -1 ? null : -1, tags: [] })}
                >
                  <span className="concept-down">{THUMB}</span>
                </button>
              </div>
            </div>
            {/* What it's for, under its heading (direct instruction, 7 Dec
                2026). */}
            <p className="concept-feedback-hint">Frank reads your thumbs, reasons and feedback when it regenerates a new version.</p>
            {tags.length > 0 && (
              <div className="concept-tags" role="group" aria-label={c.rating === -1 ? "Why not" : "What works"}>
                {tags.map((t) => (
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
            )}
            <textarea
              className="bin concept-note"
              rows={2}
              maxLength={2000}
              placeholder="What should change? Such as too salesy, or lead with the product"
              aria-label="Note"
              value={note ?? c.note ?? ""}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => {
                if (note !== null && note.trim() !== (c.note ?? "")) set({ note: note.trim() || null });
              }}
            />
            <div className="concept-feedback-f">
              {!editing && (
                <button
                  type="button"
                  className="btn sm"
                  disabled={regenerate.isPending || update.isPending}
                  onClick={async () => {
                    // The note as typed, saved first, so it's what Frank reads.
                    const typed = note === null ? null : note.trim() || null;
                    try {
                      if (typed !== null && typed !== (c.note ?? null)) await update.mutateAsync({ concept: c, change: { note: typed } });
                      regenerate.mutate({ conceptId: c.id });
                    } catch {
                      // Said under the card (update.error).
                    }
                  }}
                >
                  {regenerate.isPending ? "Regenerating…" : "Regenerate with Feedback"}
                </button>
              )}
            </div>
          </section>
          {people.length > 0 && <p className="concept-by">{people.join(" · ")}</p>}
          {(update.error || regenerate.error) && (
            <p className="autherr">{errorMessage(update.error ?? regenerate.error, "Couldn't save that")}</p>
          )}
        </div>
      )}
    </article>
  );
}

// The thumb from the Facebook post's Like (PlatformPost), turned over for
// thumbs down.
const THUMB = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 22V11l5-9a2.5 2.5 0 0 1 2.5 3.2L13.5 9H20a2 2 0 0 1 2 2.4l-1.7 8A2 2 0 0 1 18.3 21H7z" />
    <path d="M7 11H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3" />
  </svg>
);

function Options({
  label,
  items,
  picked,
  disabled,
  onPick,
}: {
  label: string;
  items: string[];
  picked: number;
  disabled: boolean;
  onPick: (i: number) => void;
}) {
  if (!items.length) return null;
  return (
    <div className="concept-part">
      <span className="concept-k">{label}</span>
      <div className="concept-opts" role="radiogroup" aria-label={label}>
        {items.map((t, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={picked === i}
            className="concept-opt"
            disabled={disabled}
            onClick={() => onPick(i)}
          >
            <span className="concept-opt-n">{i + 1}</span>
            <span>{t}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ConceptEditor({
  concept,
  saving,
  onSave,
  onCancel,
}: {
  concept: ConceptRow;
  saving: boolean;
  onSave: (fields: ConceptFields) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(concept.title);
  const [visual, setVisual] = useState(concept.visual_concept ?? "");
  const [toi, setToi] = useState([0, 1, 2].map((i) => concept.text_on_image[i] ?? ""));
  const [copy, setCopy] = useState([0, 1, 2].map((i) => concept.copy_options[i] ?? ""));
  const [approach, setApproach] = useState(concept.approach_notes ?? "");
  return (
    <form
      className="concept-edit"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({
          title: title.trim() || concept.title,
          visual_concept: visual.trim() || null,
          text_on_image: toi.map((t) => t.trim()).filter(Boolean),
          copy_options: copy.map((t) => t.trim()).filter(Boolean),
          approach_notes: approach.trim() || null,
        });
      }}
    >
      <label className="concept-k" htmlFor={`t-${concept.id}`}>
        Title
      </label>
      <input id={`t-${concept.id}`} className="bin one" value={title} onChange={(e) => setTitle(e.target.value)} />
      <label className="concept-k" htmlFor={`v-${concept.id}`}>
        Visual Concept
      </label>
      <textarea id={`v-${concept.id}`} className="bin" rows={4} value={visual} onChange={(e) => setVisual(e.target.value)} />
      {toi.map((t, i) => (
        <textarea
          key={`toi${i}`}
          className="bin"
          rows={1}
          aria-label={`Text on Image ${i + 1}`}
          placeholder={`Text on Image ${i + 1}`}
          value={t}
          onChange={(e) => setToi((list) => list.map((x, j) => (j === i ? e.target.value : x)))}
        />
      ))}
      {copy.map((t, i) => (
        <textarea
          key={`copy${i}`}
          className="bin"
          rows={3}
          aria-label={`Caption ${i + 1}`}
          placeholder={`Caption ${i + 1}`}
          value={t}
          onChange={(e) => setCopy((list) => list.map((x, j) => (j === i ? e.target.value : x)))}
        />
      ))}
      <label className="concept-k" htmlFor={`a-${concept.id}`}>
        Approach
      </label>
      <textarea id={`a-${concept.id}`} className="bin" rows={2} value={approach} onChange={(e) => setApproach(e.target.value)} />
      <div className="concept-thumbs">
        <button type="button" className="btn sm" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary sm" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
