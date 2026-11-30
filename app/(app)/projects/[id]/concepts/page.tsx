"use client";

import { use, useMemo, useState } from "react";
import Link from "next/link";
import { useProject } from "@/hooks/use-project";
import { useIsStaff } from "@/hooks/use-is-staff";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useKnowledgeEntries } from "@/hooks/use-knowledge-entries";
import { useClientPreferences } from "@/hooks/use-client-preferences";
import { useCreatives } from "@/hooks/use-creatives";
import {
  useAddConceptsToPlanner,
  useConceptRequests,
  useDeleteConceptSet,
  useGenerateConcepts,
  useHideConceptSet,
  useMoreIdeas,
  useRegenerateConcept,
  useSavedIdeas,
  useWriteUpIdeas,
  type ConceptRequestRow,
} from "@/hooks/use-concepts";
import { ConceptCard } from "@/components/concepts/ConceptCard";
import { IdeaCard } from "@/components/concepts/IdeaCard";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useMyMembership } from "@/hooks/use-my-membership";
import { seesAllClients } from "@/lib/roles";
import { useCurrentUser } from "@/hooks/use-current-user";
import { conceptsAllowed } from "@/lib/plans";
import { conceptGateMissing } from "@/lib/concept-gate";
import { KNOWLEDGE_SECTIONS } from "@/lib/knowledge-sections";
import { CONCEPT_PLATFORMS, MAX_CONCEPTS } from "@/lib/concepts";
import { monthLabel } from "@/lib/monthly-strategy";
import { DateField } from "@/components/ui/DateField";
import { errorMessage } from "@/lib/errors";

// The concept generator (phase176, its build brief): a Content Planner's
// concepts (decided directly: they're the project's, not the client's).
// Ask for a number of concepts for a month or a date, on chosen platforms;
// Frank plans, writes and checks them from the client's brand brain, and
// they show as cards with the chain each was built through and the critic's
// verdict. The team's only, on Agency and Enterprise, once the client's
// Discovery has what it needs. Nothing is added to the planner by itself.
const monthOptions = () => {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
    return d.toISOString().slice(0, 10);
  });
};

export default function ConceptsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params);
  const { data: project } = useProject(projectId);
  const clientId = project?.client_id ?? "";
  const { data: agency } = useMyAgency();
  const { isStaff, isPending: staffPending } = useIsStaff();
  const { data: entries, isPending: entriesPending } = useKnowledgeEntries(clientId);
  const { data: prefs } = useClientPreferences(clientId || null);
  const requests = useConceptRequests(isStaff ? projectId : null);
  const generate = useGenerateConcepts(projectId);

  const months = useMemo(() => monthOptions(), []);
  const [timing, setTiming] = useState<"month" | "date">("month");
  const [month, setMonth] = useState(months[0]);
  const [date, setDate] = useState("");
  const [quantity, setQuantity] = useState(8);
  const [platforms, setPlatforms] = useState<string[]>(["instagram"]);
  const [idea, setIdea] = useState("");
  const { data: plannerPosts } = useCreatives(projectId);
  // Delete is Owners' and Admins' (phase181); hidden sets show on asking.
  const { data: me } = useMyMembership(agency?.agencyId);
  const canDelete = !!me && !me.client_id && seesAllClients(me.role);
  const [showHidden, setShowHidden] = useState(false);
  const hiddenCount = (requests.data ?? []).filter((r) => r.hidden_at).length;
  const shownRequests = (requests.data ?? []).filter((r) => showHidden || !r.hidden_at);

  if (staffPending || !agency || !project) return <div className="pad" />;
  if (!isStaff) {
    return (
      <div className="pad">
        <div className="empty">
          <b>Concepts are your agency&rsquo;s</b>
        </div>
      </div>
    );
  }
  if (project.delivery !== "scheduled") {
    return (
      <div className="pad narrow">
        <h1 className="h1">Concept Generator</h1>
        <p className="sub">Concepts are for Content Planners.</p>
      </div>
    );
  }
  if (!conceptsAllowed(agency.plan)) {
    return (
      <div className="pad narrow">
        <h1 className="h1">Concept Generator</h1>
        <p className="sub">The concept generator is on the Agency and Enterprise plans. See Workspace Settings → Billing → Plans.</p>
      </div>
    );
  }
  const missing = entriesPending ? [] : conceptGateMissing(entries ?? []);
  const label = (key: string) => KNOWLEDGE_SECTIONS.find((s) => s.key === key)?.label ?? key;

  // A hint for a month, never a choice (the brief): the contract's posts a
  // month, less those already planned in this planner that month.
  const planned = timing === "month" ? (plannerPosts ?? []).filter((c) => !c.archived_at && c.scheduled_at?.slice(0, 7) === month.slice(0, 7)).length : 0;
  const contracted = prefs?.contracted_posts_per_month ?? null;
  const suggested = contracted ? Math.max(0, contracted - planned) : null;
  const canGenerate =
    !missing.length && platforms.length > 0 && quantity >= 1 && quantity <= (timing === "date" ? 3 : MAX_CONCEPTS) && (timing === "month" || !!date) && !generate.isPending;

  return (
    <div className="pad concepts">
      <div className="pageh">
        <Link className="concept-back" href={`/projects/${projectId}`}>
          {project.name}
        </Link>
        <div className="concept-title">
          <h1 className="h1">Concept Generator</h1>
          {/* Straight to what it's written from (direct instruction). */}
          <Link className="btn sm" href={`/clients/${clientId}/settings/knowledge`}>
            Knowledge
          </Link>
        </div>
        <p className="sub">
          Frank suggests post ideas for this planner from {project.clients?.name ?? "the client"}&rsquo;s Discovery,
          strategy and your house style. They&rsquo;re ideas until you add them to the Table.
        </p>
      </div>

      {missing.length > 0 && (
        <div className="kb-gate" role="status">
          <b>Before Frank can suggest concepts</b>
          <p>
            Write in{" "}
            {missing.map((key, i) => (
              <span key={key}>
                {i > 0 && (i === missing.length - 1 ? " and " : ", ")}
                <Link href={`/clients/${clientId}/settings/knowledge#kb-${key}`}>{label(key)}</Link>
              </span>
            ))}{" "}
            in Discovery.
          </p>
        </div>
      )}

      <form
        className="panel concept-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!canGenerate) return;
          generate.mutate({
            projectId,
            month: timing === "month" ? month : null,
            date: timing === "date" ? date : null,
            quantity,
            platforms,
            idea,
          });
        }}
      >
        <div className="concept-row">
          <div className="field">
            <label>When</label>
            <div className="chips">
              <button type="button" className="chip" aria-pressed={timing === "month"} onClick={() => setTiming("month")}>
                A Month
              </button>
              <button type="button" className="chip" aria-pressed={timing === "date"} onClick={() => setTiming("date")}>
                One Date
              </button>
            </div>
          </div>
          <div className="field">
            <label htmlFor="cMonth">{timing === "month" ? "Month" : "Date"}</label>
            {timing === "month" ? (
              <select id="cMonth" className="bin one" value={month} onChange={(e) => setMonth(e.target.value)}>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {monthLabel(m)}
                  </option>
                ))}
              </select>
            ) : (
              <DateField id="cMonth" className="bin one" value={date} onChange={setDate} />
            )}
          </div>
          <div className="field">
            <label htmlFor="cQty">How Many</label>
            <input
              id="cQty"
              className="bin one"
              type="number"
              min={1}
              max={timing === "date" ? 3 : MAX_CONCEPTS}
              value={quantity}
              onChange={(e) => setQuantity(Math.floor(Number(e.target.value) || 0))}
            />
            {timing === "month" && suggested !== null && (
              <span className="concept-hint">
                Suggested: {suggested} ({contracted} a month in the contract, {planned} already planned)
              </span>
            )}
          </div>
        </div>
        <div className="field">
          <label>Platforms</label>
          <div className="chips">
            {CONCEPT_PLATFORMS.map((p) => (
              <button
                key={p.key}
                type="button"
                className="chip"
                aria-pressed={platforms.includes(p.key)}
                onClick={() => setPlatforms((list) => (list.includes(p.key) ? list.filter((k) => k !== p.key) : [...list, p.key]))}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="cIdea">
            A Rough Idea <span className="hint">(optional: Frank builds every concept around it)</span>
          </label>
          <textarea id="cIdea" className="bin" rows={2} maxLength={2000} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="A theme, product or moment to build on, such as a new launch or a festive offer" />
        </div>
        {generate.error && <p className="autherr">{errorMessage(generate.error, "Couldn't suggest concepts")}</p>}
        <div className="concept-acts">
          <button type="submit" className="btn primary" disabled={!canGenerate}>
            {generate.isPending ? "Frank is working…" : `Suggest ${quantity} Idea${quantity === 1 ? "" : "s"}`}
          </button>
          {generate.isPending && (
            <span className="concept-hint ai-working">Planning them. This can take half a minute.</span>
          )}
        </div>
      </form>

      {requests.isError && <p className="autherr">{errorMessage(requests.error, "Couldn't load the concepts")}</p>}
      <SavedIdeas projectId={projectId} teamUserIds={project.default_team_user_ids ?? []} isAdmin={canDelete} />

      {/* Hidden sets (phase181) only on asking. */}
      {hiddenCount > 0 && (
        <p className="concept-hidden-toggle">
          <button type="button" className="badd" onClick={() => setShowHidden((v) => !v)}>
            {showHidden ? "Hide hidden sets" : `Show hidden sets (${hiddenCount})`}
          </button>
        </p>
      )}
      {shownRequests.map((r, i) => (
        <RequestBlock
          key={r.id}
          request={r}
          open={i === 0 && !r.hidden_at}
          projectId={projectId}
          teamUserIds={project.default_team_user_ids ?? []}
          canDelete={canDelete}
        />
      ))}
    </div>
  );
}

function RequestBlock({
  request,
  open,
  projectId,
  teamUserIds,
  canDelete,
}: {
  request: ConceptRequestRow;
  open: boolean;
  projectId: string;
  teamUserIds: string[];
  canDelete: boolean;
}) {
  const hide = useHideConceptSet(projectId);
  const remove = useDeleteConceptSet(projectId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const add = useAddConceptsToPlanner(projectId, teamUserIds);
  const regenerate = useRegenerateConcept(projectId);
  const writeUp = useWriteUpIdeas(projectId);
  const more = useMoreIdeas(projectId);
  const [redoing, setRedoing] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // The written-up concepts' own line, apart from the ideas'.
  const [writtenNote, setWrittenNote] = useState<string | null>(null);
  const when = request.month ? monthLabel(request.month) : request.on_date ? new Date(`${request.on_date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
  const platforms = request.platforms.map((k) => CONCEPT_PLATFORMS.find((p) => p.key === k)?.label ?? k).join(", ");
  // Ideas first (phase179), then those written up. Saved ones are in their
  // folders above, not here (phase182).
  const here = request.concepts.filter((c) => !c.saved_at || c.creative_id);
  const savedCount = request.concepts.length - here.length;
  const ideas = here.filter((c) => c.state === "idea" || c.state === "ok");
  const okd = ideas.filter((c) => c.state === "ok");
  const dismissed = here.filter((c) => c.state === "dismissed");
  const written = here.filter((c) => c.state === "written");
  const picked = written.filter((c) => selected.has(c.id) && !c.creative_id);
  const disliked = written.filter((c) => c.rating === -1 && !c.creative_id);
  const inPlanner = written.filter((c) => c.creative_id).length;
  // The newest set opens only while something in it still needs deciding;
  // one whose ideas are all saved, dismissed or in the Table stays folded.
  const [shown, setShown] = useState(open && (ideas.length > 0 || written.some((c) => !c.creative_id)));
  const total = ideas.length + written.length;
  return (
    <section className="concept-req">
      <div className="concept-req-top">
        <button type="button" className="concept-req-h" aria-expanded={shown} onClick={() => setShown((s) => !s)}>
          <b>
            {total ? `${total} idea${total === 1 ? "" : "s"}` : "No ideas left"} for {when}
          </b>
          <span>
            {platforms} · asked {new Date(request.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
            {request.created_by_name ? ` by ${request.created_by_name}` : ""}
            {written.length ? ` · ${written.length} written up` : ""}
            {savedCount ? ` · ${savedCount} saved for later` : ""}
            {inPlanner ? ` · ${inPlanner} in the Table` : ""}
          </span>
        </button>
        <span className="concept-req-acts">
          {request.hidden_at && <span className="tag amber">Hidden</span>}
          <button
            type="button"
            className="btn sm"
            disabled={hide.isPending}
            onClick={() => hide.mutate({ requestId: request.id, hidden: !request.hidden_at })}
          >
            {request.hidden_at ? "Show" : "Hide"}
          </button>
          {canDelete && (
            <button type="button" className="btn sm" onClick={() => setConfirmDelete(true)}>
              Delete
            </button>
          )}
        </span>
      </div>
      {hide.error && <p className="autherr">{errorMessage(hide.error, "Couldn't change that")}</p>}
      {confirmDelete && (
        <ConfirmDialog
          title="Delete These Ideas?"
          message={`This deletes the ${here.length} idea${here.length === 1 ? "" : "s"} in this set for everyone, for good.${savedCount ? ` The ${savedCount} saved for later stay in their folders.` : ""} Posts already in the Table stay. Their ratings and notes stop teaching Frank; to keep those, Hide the set instead.`}
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          isPending={remove.isPending}
          error={remove.error}
          errorFallback="Couldn't delete them"
          onConfirm={() => remove.mutate(request.id, { onSuccess: () => setConfirmDelete(false) })}
          onClose={() => setConfirmDelete(false)}
        />
      )}
      {shown && (
        <>
          {request.idea && <p className="concept-idea">Rough idea: {request.idea}</p>}
          {request.dates.length > 0 && (
            <details className="concept-dates">
              <summary>Dates Frank considered ({request.dates.filter((d) => d.use).length} used)</summary>
              <ul>
                {request.dates.map((d, i) => (
                  <li key={i} className={d.use ? "" : "skipped"}>
                    <b>{d.name}</b> {d.date && `· ${d.date}`} · {d.use ? "used" : "skipped"}: {d.why}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {(ideas.length > 0 || dismissed.length > 0) && (
            <>
              <div className="concept-bar">
                <button
                  type="button"
                  className="btn primary sm"
                  disabled={!okd.length || writeUp.isPending}
                  onClick={() =>
                    writeUp.mutate(
                      okd.map((c) => c.id),
                      { onSuccess: (r) => setNote(`${r.written} written up below.`) },
                    )
                  }
                >
                  {writeUp.isPending ? "Writing them up…" : `Write Up OK’d${okd.length ? ` (${okd.length})` : ""}`}
                </button>
                <button
                  type="button"
                  className="btn sm"
                  disabled={!dismissed.length || more.isPending}
                  onClick={() => more.mutate(request.id, { onSuccess: (r) => setNote(`${r.added} new idea${r.added === 1 ? "" : "s"}.`) })}
                >
                  {more.isPending ? "Thinking…" : `More Ideas${dismissed.length ? ` (${dismissed.length})` : ""}`}
                </button>
                {writeUp.isPending && <span className="concept-hint ai-working">Writing and checking them. This can take a minute.</span>}
                {!writeUp.isPending && note && <span className="concept-hint">{note}</span>}
              </div>
              {(writeUp.error || more.error) && <p className="autherr">{errorMessage(writeUp.error ?? more.error, "Couldn't do that")}</p>}
              <div className="concept-grid">
                {ideas.map((c) => (
                  <IdeaCard key={c.id} idea={c} projectId={projectId} />
                ))}
              </div>
              {dismissed.length > 0 && (
                <details className="idea-dismissed-list">
                  <summary>Dismissed ({dismissed.length})</summary>
                  {dismissed.map((c) => (
                    <IdeaCard key={c.id} idea={c} projectId={projectId} />
                  ))}
                </details>
              )}
            </>
          )}
          {written.length > 0 && (
          <>
          <h4 className="concept-sub">Written Up</h4>
          <div className="concept-bar">
            <button
              type="button"
              className="btn primary sm"
              disabled={!picked.length || add.isPending}
              onClick={() =>
                add.mutate(picked, {
                  onSuccess: (n) => {
                    setSelected(new Set());
                    setWrittenNote(`${n} added to the Table at Concept.`);
                  },
                })
              }
            >
              {add.isPending ? "Adding…" : `Add Selected to Table${picked.length ? ` (${picked.length})` : ""}`}
            </button>
            <button
              type="button"
              className="btn sm"
              disabled={!disliked.length || redoing}
              onClick={async () => {
                setRedoing(true);
                setWrittenNote(null);
                let done = 0;
                // Two at a time, so a batch doesn't crowd the AI provider.
                for (let i = 0; i < disliked.length; i += 2) {
                  const results = await Promise.allSettled(disliked.slice(i, i + 2).map((c) => regenerate.mutateAsync({ conceptId: c.id })));
                  done += results.filter((r) => r.status === "fulfilled").length;
                }
                setRedoing(false);
                setWrittenNote(`${done} of ${disliked.length} regenerated.`);
              }}
            >
              {redoing ? "Regenerating…" : `Regenerate All Thumbs-Down${disliked.length ? ` (${disliked.length})` : ""}`}
            </button>
            {writtenNote && <span className="concept-hint">{writtenNote}</span>}
          </div>
          {add.error && <p className="autherr">{errorMessage(add.error, "Couldn't add them")}</p>}
          <div className="concept-grid">
            {written.map((c) => (
              <ConceptCard
                key={c.id}
                concept={c}
                projectId={projectId}
                selected={selected.has(c.id)}
                onSelect={(on) =>
                  setSelected((set) => {
                    const next = new Set(set);
                    if (on) next.add(c.id);
                    else next.delete(c.id);
                    return next;
                  })
                }
              />
            ))}
          </div>
          </>
          )}
        </>
      )}
    </section>
  );
}

// Saved Ideas (phase182, decided directly): a folder for each person on the
// project, everyone's open to all. Short ideas are written up from here;
// written ones rated, edited, regenerated and added to the Table. Unsave is
// the folder's owner's, or an Owner's or Admin's.
function SavedIdeas({ projectId, teamUserIds, isAdmin }: { projectId: string; teamUserIds: string[]; isAdmin: boolean }) {
  const saved = useSavedIdeas(projectId);
  const { data: me } = useCurrentUser();
  const add = useAddConceptsToPlanner(projectId, teamUserIds);
  const [folder, setFolder] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [note, setNote] = useState<string | null>(null);
  const rows = saved.data ?? [];
  if (!rows.length) return null;
  const folders = [...new Set(rows.map((c) => c.saved_by ?? ""))]
    .map((id) => ({ id, name: rows[0].names[id] ?? "Someone", count: rows.filter((c) => (c.saved_by ?? "") === id).length }))
    .sort((a, b) => (a.id === me?.id ? -1 : b.id === me?.id ? 1 : a.name.localeCompare(b.name)));
  // Closed until a folder is picked (direct instruction: the names in the
  // heading, the ideas only when one is chosen).
  const open = folders.find((f) => f.id === folder) ?? null;
  const items = open ? rows.filter((c) => (c.saved_by ?? "") === open.id) : [];
  const canUnsave = !!open && (isAdmin || open.id === me?.id);
  const short = items.filter((c) => c.state !== "written");
  const written = items.filter((c) => c.state === "written");
  const picked = written.filter((c) => selected.has(c.id));
  return (
    <section className="saved-ideas" aria-label="Saved Ideas">
      <div className="saved-head">
        <h2 className="concept-sub">Saved Ideas</h2>
        <div className="chips saved-folders" role="group" aria-label="Folders">
          {folders.map((f) => (
            <button
              key={f.id}
              type="button"
              className="chip"
              aria-pressed={f.id === open?.id}
              aria-expanded={f.id === open?.id}
              onClick={() => {
                setFolder((cur) => (cur === f.id ? null : f.id));
                setSelected(new Set());
                setNote(null);
              }}
            >
              {f.name} · {f.count}
            </button>
          ))}
        </div>
      </div>
      {written.length > 0 && (
        <div className="concept-bar">
          <button
            type="button"
            className="btn primary sm"
            disabled={!picked.length || add.isPending}
            onClick={() =>
              add.mutate(picked, {
                onSuccess: (n) => {
                  setSelected(new Set());
                  setNote(`${n} added to the Table at Concept.`);
                },
              })
            }
          >
            {add.isPending ? "Adding…" : `Add Selected to Table${picked.length ? ` (${picked.length})` : ""}`}
          </button>
          {note && <span className="concept-hint">{note}</span>}
        </div>
      )}
      {add.error && <p className="autherr">{errorMessage(add.error, "Couldn't add them")}</p>}
      <div className="concept-grid">
        {short.map((c) => (
          <IdeaCard key={c.id} idea={c} projectId={projectId} inFolder canUnsave={canUnsave} />
        ))}
        {written.map((c) => (
          <ConceptCard
            key={c.id}
            concept={c}
            projectId={projectId}
            inFolder
            canUnsave={canUnsave}
            selected={selected.has(c.id)}
            onSelect={(on) =>
              setSelected((set) => {
                const next = new Set(set);
                if (on) next.add(c.id);
                else next.delete(c.id);
                return next;
              })
            }
          />
        ))}
      </div>
    </section>
  );
}
