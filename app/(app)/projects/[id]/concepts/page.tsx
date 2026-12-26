"use client";

import { use, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
  useWritingIdeas,
  useConceptReferenceFiles,
  uploadConceptReferences,
  discardConceptReferences,
  referenceFileProblem,
  REFERENCE_FILE_TYPES,
  REFERENCE_FILES_MAX,
  type ReferenceUpload,
  type ConceptRequestRow,
  type ConceptRow,
} from "@/hooks/use-concepts";
import { ConceptCard, conceptWhen } from "@/components/concepts/ConceptCard";
import { IdeaCard } from "@/components/concepts/IdeaCard";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import { ComputerLink } from "@/components/ui/ComputerLink";
import { RowActionsMenu } from "@/components/ui/RowActionsMenu";
import { useMyMembership } from "@/hooks/use-my-membership";
import { seesAllClients } from "@/lib/roles";
import { useCurrentUser } from "@/hooks/use-current-user";
import { conceptsAllowed } from "@/lib/plans";
import { conceptGateMissing } from "@/lib/concept-gate";
import { ALL_KNOWLEDGE_SECTIONS } from "@/lib/knowledge-sections";
import { CONCEPT_PLATFORMS, MAX_CONCEPTS } from "@/lib/concepts";
import { monthLabel } from "@/lib/monthly-strategy";
import { DateField } from "@/components/ui/DateField";
import { errorMessage } from "@/lib/errors";
import { AiErrorText } from "@/components/ai/AiErrorText";

// The concept generator (phase176, its build brief): a Content Planner's
// concepts (decided directly: they're the project's, not the client's).
// Frank plans, writes and checks them from the client's brand brain.
// The team's only, on Agency and Enterprise, once the client's Discovery
// has what it needs. Nothing is added to the planner by itself.
//
// Laid out by stage (decided directly, 5 Dec 2026: ideas and what's written
// up were hard to tell apart, mixed in each set): an Idea, a short pitch,
// is written up into a Concept, which is added to the Table as a Post. A
// tab for each, across every set, and one for Saved; asking for more is a
// window from New Ideas, rather than a form always at the top.
type Stage = "ideas" | "concepts" | "table" | "saved";

const monthOptions = () => {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
    return d.toISOString().slice(0, 10);
  });
};

// What a set holds at each stage. Saved ones are in their folders (phase182),
// and a regenerated concept's old one is already left out.
function partsOf(r: ConceptRequestRow) {
  const unsaved = r.concepts.filter((c) => !c.saved_at && !c.creative_id);
  return {
    ideas: unsaved.filter((c) => c.state === "idea" || c.state === "ok"),
    dismissed: unsaved.filter((c) => c.state === "dismissed"),
    concepts: unsaved.filter((c) => c.state === "written"),
    added: r.concepts.filter((c) => !!c.creative_id),
  };
}

const setWhen = (r: ConceptRequestRow) =>
  r.month
    ? monthLabel(r.month)
    : r.on_date
      ? new Date(`${r.on_date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
      : "";

export default function ConceptsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = use(params);
  const { data: project } = useProject(projectId);
  const clientId = project?.client_id ?? "";
  const { data: agency } = useMyAgency();
  const { isStaff, isPending: staffPending } = useIsStaff();
  const { data: entries, isPending: entriesPending } = useKnowledgeEntries(clientId);
  const requests = useConceptRequests(isStaff ? projectId : null);
  const saved = useSavedIdeas(isStaff ? projectId : null);
  // Delete is Owners' and Admins' (phase181); hidden requests show on asking.
  const { data: me } = useMyMembership(agency?.agencyId);
  const canDelete = !!me && !me.client_id && seesAllClients(me.role);
  const [showHidden, setShowHidden] = useState(false);
  const [asking, setAsking] = useState(false);
  // Files Frank couldn't read for the last request (too large or long).
  const [skipped, setSkipped] = useState<string[]>([]);
  // The stage picked; until then, where there's something to do, or the
  // one asked for (back from a post opened from In the Table).
  const asked = useSearchParams().get("stage");
  const [picked, setPicked] = useState<Stage | null>(asked === "ideas" || asked === "concepts" || asked === "table" || asked === "saved" ? asked : null);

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
  const label = (key: string) => ALL_KNOWLEDGE_SECTIONS.find((s) => s.key === key)?.label ?? key;
  const teamUserIds = project.default_team_user_ids ?? [];

  const all = requests.data ?? [];
  const hiddenCount = all.filter((r) => r.hidden_at).length;
  const shown = all.filter((r) => showHidden || !r.hidden_at);
  const ideaCount = shown.reduce((n, r) => n + partsOf(r).ideas.length, 0);
  const concepts = shown.flatMap((r) => partsOf(r).concepts);
  // What's in the Table is a record, from every set.
  const added = all.flatMap((r) => partsOf(r).added).sort((a, b) => (b.added_at ?? "").localeCompare(a.added_at ?? ""));
  const savedCount = saved.data?.length ?? 0;
  // Where there's something to do, chosen once they've loaded, then kept:
  // it doesn't move away as the last concept is added.
  const opening: Stage = ideaCount === 0 && concepts.length > 0 ? "concepts" : "ideas";
  if (picked === null && requests.data) setPicked(opening);
  const stage: Stage = picked ?? opening;

  const tabs: { key: Stage; label: string; n: number }[] = [
    { key: "ideas", label: "Ideas", n: ideaCount },
    { key: "concepts", label: "Concepts", n: concepts.length },
    { key: "table", label: "In the Table", n: added.length },
  ];

  return (
    <div className="pad concepts">
      <div className="pageh">
        <Link className="concept-back" href={`/projects/${projectId}`}>
          {project.name}
        </Link>
        <div className="concept-title">
          <h1 className="h1">Concept Generator</h1>
          {/* Straight to what it's written from (direct instruction). */}
          <Link className="btn sm phone-hide" href={`/clients/${clientId}/settings/knowledge`}>
            Knowledge
          </Link>
          <button type="button" className="btn primary sm concept-new" disabled={missing.length > 0} onClick={() => setAsking(true)}>
            + New Ideas
          </button>
        </div>
        {/* Three paragraphs (direct instruction, 7 Dec 2026). */}
        <div className="cg-intro">
          <p className="sub">
            Frank suggests post ideas for this planner from {project.clients?.name ?? "the client"}&rsquo;s Discovery, strategy and
            your house style.
          </p>
          <p className="sub">Write up the ideas you like into concepts, then add the concepts you want to the Table as posts.</p>
          <p className="sub">Save any idea or concept to come back to later: it moves to Saved, into your own folder.</p>
        </div>
      </div>

      {missing.length > 0 && (
        <div className="kb-gate" role="status">
          <b>Before Frank can suggest concepts</b>
          <p>
            Write in{" "}
            {missing.map((key, i) => (
              <span key={key}>
                {i > 0 && (i === missing.length - 1 ? " and " : ", ")}
                <ComputerLink href={`/clients/${clientId}/settings/knowledge#kb-${key}`}>{label(key)}</ComputerLink>
              </span>
            ))}{" "}
            in Discovery.
          </p>
        </div>
      )}

      {asking && (
        <NewIdeas
          projectId={projectId}
          clientId={clientId}
          onClose={() => setAsking(false)}
          onDone={(left) => {
            setAsking(false);
            setPicked("ideas");
            setSkipped(left);
          }}
        />
      )}

      {/* The stages in order, then Saved apart (decided directly). */}
      <div className="stage-tabs">
        <div className="stage-flow" role="tablist" aria-label="Stages">
          {tabs.map((t, i) => (
            <span key={t.key} className="stage-step">
              {i > 0 && (
                <svg className="stage-arrow" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              )}
              <button type="button" role="tab" className="stage-tab" aria-selected={stage === t.key} onClick={() => setPicked(t.key)}>
                {t.label} <span className="stage-n">{t.n}</span>
              </button>
            </span>
          ))}
        </div>
        <div className="stage-side">
          <button type="button" role="tab" className="stage-tab" aria-selected={stage === "saved"} onClick={() => setPicked("saved")}>
            Saved <span className="stage-n">{savedCount}</span>
          </button>
          {hiddenCount > 0 && (
            <button type="button" className="badd" onClick={() => setShowHidden((v) => !v)}>
              {showHidden ? "Leave out hidden requests" : `Show hidden requests (${hiddenCount})`}
            </button>
          )}
        </div>
      </div>

      {requests.isError && <p className="autherr">{errorMessage(requests.error, "Couldn't load the concepts")}</p>}
      {skipped.length > 0 && (
        <p className="concept-hint stage-lead" role="status">
          Frank couldn&rsquo;t read {skipped.join(", ")} (too large, too long, or past the 10-file limit), so the ideas were made without {skipped.length === 1 ? "it" : "them"}.
        </p>
      )}

      {stage === "ideas" && <IdeasStage projectId={projectId} sets={shown} canDelete={canDelete} onAsk={missing.length ? null : () => setAsking(true)} />}
      {stage === "concepts" && <ConceptsStage projectId={projectId} concepts={concepts} teamUserIds={teamUserIds} />}
      {stage === "table" && <TableStage added={added} />}
      {stage === "saved" && <SavedStage projectId={projectId} teamUserIds={teamUserIds} isAdmin={canDelete} />}
    </div>
  );
}

// Asking for ideas: when, how many, where and around what (the brief).
function NewIdeas({
  projectId,
  clientId,
  onClose,
  onDone,
}: {
  projectId: string;
  clientId: string;
  onClose: () => void;
  onDone: (skipped: string[]) => void;
}) {
  const generate = useGenerateConcepts(projectId);
  const { data: agency } = useMyAgency();
  // Something to build on (phase193): uploaded as they're picked, each with
  // a preview; taken back out if the window's cancelled.
  const [uploads, setUploads] = useState<(ReferenceUpload & { preview: string | null })[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const addFiles = async (picked: File[]) => {
    setUploadError(null);
    const room = REFERENCE_FILES_MAX - uploads.length;
    const problem = picked.map(referenceFileProblem).find(Boolean);
    if (problem) return setUploadError(problem);
    if (picked.length > room) return setUploadError(`Up to ${REFERENCE_FILES_MAX} files to build on.`);
    if (!agency) return;
    setUploading(true);
    try {
      const saved = await uploadConceptReferences(agency.agencyId, picked);
      setUploads((list) => [
        ...list,
        ...saved.map((u, i) => ({ ...u, preview: picked[i].type.startsWith("image/") ? URL.createObjectURL(picked[i]) : null })),
      ]);
    } catch (e) {
      setUploadError(errorMessage(e, "Couldn't upload that"));
    } finally {
      setUploading(false);
    }
  };
  const remove = (id: string) => {
    discardConceptReferences([id]);
    setUploads((list) => list.filter((u) => u.id !== id));
  };
  const cancel = () => {
    discardConceptReferences(uploads.map((u) => u.id));
    onClose();
  };
  const { data: prefs } = useClientPreferences(clientId || null);
  const { data: plannerPosts } = useCreatives(projectId);
  const months = useMemo(() => monthOptions(), []);
  const [timing, setTiming] = useState<"month" | "date">("month");
  const [month, setMonth] = useState(months[0]);
  const [date, setDate] = useState("");
  const [quantity, setQuantity] = useState(8);
  const [platforms, setPlatforms] = useState<string[]>(["instagram"]);
  const [idea, setIdea] = useState("");

  // A hint for a month, never a choice (the brief): the contract's posts a
  // month, less those already planned in this planner that month.
  const planned = timing === "month" ? (plannerPosts ?? []).filter((c) => !c.archived_at && c.scheduled_at?.slice(0, 7) === month.slice(0, 7)).length : 0;
  const contracted = prefs?.contracted_posts_per_month ?? null;
  const suggested = contracted ? Math.max(0, contracted - planned) : null;
  const canGenerate =
    platforms.length > 0 && quantity >= 1 && quantity <= (timing === "date" ? 3 : MAX_CONCEPTS) && (timing === "month" || !!date) && !generate.isPending && !uploading;

  return (
    <Modal
      title="New Ideas"
      onClose={() => {
        if (!generate.isPending) cancel();
      }}
      hideCloseButton
      footer={
        <>
          {generate.isPending && <span className="concept-hint ai-working">Planning them. This can take half a minute.</span>}
          <button type="button" className="btn" disabled={generate.isPending} onClick={cancel}>
            Cancel
          </button>
          <button type="submit" form="concept-form" className="btn primary" disabled={!canGenerate}>
            {generate.isPending ? "Frank is working…" : `Suggest ${quantity} Idea${quantity === 1 ? "" : "s"}`}
          </button>
        </>
      }
    >
      <form
        id="concept-form"
        className="concept-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!canGenerate) return;
          generate.mutate(
            {
              projectId,
              month: timing === "month" ? month : null,
              date: timing === "date" ? date : null,
              quantity,
              platforms,
              idea,
              referenceAssetIds: uploads.map((u) => u.id),
            },
            { onSuccess: (r) => onDone(r.skipped ?? []) },
          );
        }}
      >
        <div className="concept-row">
          <div className="field">
            <label>When</label>
            <div className="tray" role="group" aria-label="When">
              <button type="button" aria-pressed={timing === "month"} onClick={() => setTiming("month")}>
                A Month
              </button>
              <button type="button" aria-pressed={timing === "date"} onClick={() => setTiming("date")}>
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
          </div>
        </div>
        {timing === "month" && suggested !== null && (
          <p className="concept-hint">
            Suggested: {suggested} ({contracted} a month in the contract, {planned} already planned)
          </p>
        )}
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
            A Rough Idea <span className="hint opt">(optional: Frank builds every idea around it)</span>
          </label>
          <textarea
            id="cIdea"
            className="bin"
            rows={3}
            maxLength={2000}
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder="A theme, product or moment to build on, such as a new launch or a festive offer"
          />
        </div>
        <div className="field">
          <label htmlFor="cFiles">
            Something to Build On <span className="hint opt">(optional: a product shot, key visual, moodboard, past ad or brand deck)</span>
          </label>
          <label
            className={`ref-drop${uploading ? " busy" : ""}`}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void addFiles([...e.dataTransfer.files]);
            }}
          >
            <input
              id="cFiles"
              type="file"
              multiple
              accept={REFERENCE_FILE_TYPES.join(",")}
              disabled={uploading || uploads.length >= REFERENCE_FILES_MAX}
              onChange={(e) => {
                void addFiles([...(e.target.files ?? [])]);
                e.target.value = "";
              }}
            />
            {uploading
              ? "Uploading…"
              : uploads.length >= REFERENCE_FILES_MAX
                ? `${REFERENCE_FILES_MAX} files, the most there can be`
                : "Drop images or PDFs here, or click to choose, up to 5, 8MB each"}
          </label>
          {uploads.length > 0 && (
            <ul className="ref-files">
              {uploads.map((u) => (
                <li key={u.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the file just picked */}
                  {u.preview ? <img src={u.preview} alt="" /> : <span className="ref-pdf">PDF</span>}
                  <span className="ref-name">{u.filename}</span>
                  <button type="button" className="ref-x" aria-label={`Remove ${u.filename}`} onClick={() => remove(u.id)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {uploadError && <p className="autherr">{uploadError}</p>}
          <p className="concept-hint">Frank also reads the client&rsquo;s Knowledge files. It notes what matters in them all, and that note guides every step after.</p>
        </div>
        {generate.error && <p className="autherr"><AiErrorText text={errorMessage(generate.error, "Couldn't suggest ideas")} /></p>}
      </form>
    </Modal>
  );
}

// Ideas: every set's still to decide, under its set. Tick the ones to
// write up (the tick is the shared OK, phase179), then Write Up. Requests with
// nothing left to decide follow, folded to their heading.
function IdeasStage({
  projectId,
  sets,
  canDelete,
  onAsk,
}: {
  projectId: string;
  sets: ConceptRequestRow[];
  canDelete: boolean;
  onAsk: (() => void) | null;
}) {
  const writeUp = useWriteUpIdeas(projectId);
  // Anything being written up, from here or a card's own Write Up: the
  // button waits for it, rather than sending an idea twice.
  const writing = useWritingIdeas(projectId);
  const [note, setNote] = useState<string | null>(null);
  const open = sets.filter((r) => partsOf(r).ideas.length > 0 || partsOf(r).dismissed.length > 0);
  const done = sets.filter((r) => !open.includes(r));
  const ticked = open.flatMap((r) => partsOf(r).ideas.filter((c) => c.state === "ok" && !writing.has(c.id)));
  return (
    <section className="stage-panel" role="tabpanel" aria-label="Ideas">
      {ticked.length > 0 || writing.size > 0 || note ? (
        <div className="concept-bar stage-bar">
          <button
            type="button"
            className="btn primary sm"
            disabled={!ticked.length || writing.size > 0}
            onClick={() =>
              writeUp.mutate(
                ticked.map((c) => c.id),
                { onSuccess: (r) => setNote(`${r.written} written up. They're in Concepts.`) },
              )
            }
          >
            {writing.size > 0 ? "Writing them up…" : `Write Up ${ticked.length} Ticked`}
          </button>
          {writing.size > 0 && <span className="concept-hint ai-working">{writing.size === 1 ? "Writing and checking it." : `Writing and checking ${writing.size} ideas.`} This can take a minute.</span>}
          {writing.size === 0 && note && <span className="concept-hint">{note}</span>}
        </div>
      ) : (
        open.length > 0 && <p className="concept-hint stage-lead">Tick the ideas you like and write them up together, or write one up on its own.</p>
      )}
      {writeUp.error && <p className="autherr"><AiErrorText text={errorMessage(writeUp.error, "Couldn't write them up")} /></p>}
      {open.length === 0 && (
        <div className="empty stage-empty">
          <b>No ideas waiting</b>
          <span>
            {onAsk ? (
              <>
                <button type="button" className="linkish" onClick={onAsk}>
                  New Ideas
                </button>{" "}
                asks Frank for more.
              </>
            ) : (
              "Frank can suggest ideas once Discovery has what it needs."
            )}
          </span>
        </div>
      )}
      {open.map((r) => (
        <IdeaSet key={r.id} projectId={projectId} request={r} canDelete={canDelete} />
      ))}
      {done.length > 0 && (
        <>
          {/* Each request is a prompt to Frank (decided directly, 5 Dec 2026:
              "set" read as something else, and finished ones under Ideas as
              ideas gone nowhere); once all its ideas are dealt with, it
              waits here, folded, a record and its menu. */}
          <details className="past-requests">
            <summary>Past Requests ({done.length})</summary>
            <p className="concept-hint">Every idea in these has been written up, saved, added or dismissed. Each shows where they went.</p>
            {done.map((r) => (
              <IdeaSet key={r.id} projectId={projectId} request={r} canDelete={canDelete} />
            ))}
          </details>
        </>
      )}
    </section>
  );
}

// A set's heading (what was asked, when, by whom), its menu, then its ideas.
function IdeaSet({ projectId, request, canDelete }: { projectId: string; request: ConceptRequestRow; canDelete: boolean }) {
  const hide = useHideConceptSet(projectId);
  const remove = useDeleteConceptSet(projectId);
  const more = useMoreIdeas(projectId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [datesOpen, setDatesOpen] = useState(false);
  const [givenOpen, setGivenOpen] = useState(false);
  const given = !!request.reference_note || request.reference_asset_ids.length > 0;
  const { ideas, dismissed, concepts, added } = partsOf(request);
  const savedCount = request.concepts.filter((c) => c.saved_at && !c.creative_id).length;
  const platforms = request.platforms.map((k) => CONCEPT_PLATFORMS.find((p) => p.key === k)?.label ?? k).join(", ");
  const asked = new Date(request.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const after = [
    concepts.length ? `${concepts.length} in Concepts` : null,
    added.length ? `${added.length} in the Table` : null,
    savedCount ? `${savedCount} saved` : null,
  ].filter(Boolean);
  const items = [
    ...(given ? [{ label: givenOpen ? "Hide What Frank Was Given" : "What Frank Was Given", onClick: () => setGivenOpen((v) => !v) }] : []),
    ...(request.dates.length ? [{ label: datesOpen ? "Hide Dates" : "Dates Frank Considered", onClick: () => setDatesOpen((v) => !v) }] : []),
    { label: request.hidden_at ? "Show Request" : "Hide Request", onClick: () => hide.mutate({ requestId: request.id, hidden: !request.hidden_at }) },
    ...(canDelete ? [{ label: "Delete Request", onClick: () => setConfirmDelete(true), tone: "danger" as const }] : []),
  ];
  return (
    <section className={`idea-set${ideas.length || dismissed.length ? "" : " done"}`} aria-label={`Ideas for ${setWhen(request)}`}>
      <div className="idea-set-h">
        <div className="idea-set-t">
          <b>
            {setWhen(request)}
            {request.idea ? <span className="idea-set-idea"> · {request.idea}</span> : null}
          </b>
          <span>
            {ideas.length ? `${ideas.length} idea${ideas.length === 1 ? "" : "s"} to decide · ` : ""}
            {platforms} · asked {asked}
            {request.created_by_name ? ` by ${request.created_by_name}` : ""}
            {after.length ? ` · ${after.join(" · ")}` : ""}
          </span>
        </div>
        <span className="idea-set-acts">
          {request.hidden_at && <span className="tag amber">Hidden</span>}
          {dismissed.length > 0 && (
            <button type="button" className="btn sm" disabled={more.isPending} onClick={() => more.mutate(request.id)}>
              {more.isPending ? "Thinking…" : `More Ideas (${dismissed.length})`}
            </button>
          )}
          <RowActionsMenu title="Request options" items={items} />
        </span>
      </div>
      {(hide.error || more.error) && <p className="autherr"><AiErrorText text={errorMessage(hide.error ?? more.error, "Couldn't do that")} /></p>}
      {givenOpen && <ReferenceGiven request={request} />}
      {datesOpen && (
        <ul className="concept-dates">
          {request.dates.map((d, i) => (
            <li key={i} className={d.use ? "" : "skipped"}>
              <b>{d.name}</b> {d.date && `· ${d.date}`} · {d.use ? "used" : "skipped"}: {d.why}
            </li>
          ))}
        </ul>
      )}
      {confirmDelete && (
        <ConfirmDialog
          title="Delete This Request?"
          message={`This deletes its ${ideas.length + dismissed.length + concepts.length} ideas and concepts for everyone, for good.${savedCount ? ` The ${savedCount} saved stay in their folders.` : ""} Posts already in the Table stay. Their ratings and notes stop teaching Frank; to keep those, Hide the request instead.`}
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          isPending={remove.isPending}
          error={remove.error}
          errorFallback="Couldn't delete them"
          onConfirm={() => remove.mutate(request.id, { onSuccess: () => setConfirmDelete(false) })}
          onClose={() => setConfirmDelete(false)}
        />
      )}
      {ideas.length > 0 && (
        <div className="idea-grid">
          {ideas.map((c) => (
            <IdeaCard key={c.id} idea={c} projectId={projectId} />
          ))}
        </div>
      )}
      {dismissed.length > 0 && (
        <details className="idea-dismissed-list">
          <summary>Dismissed ({dismissed.length})</summary>
          {dismissed.map((c) => (
            <IdeaCard key={c.id} idea={c} projectId={projectId} />
          ))}
        </details>
      )}
    </section>
  );
}

// What a request was given to build on (phase193): its uploads, and
// Frank's note of them and the client's Knowledge files, which every step
// after planning reads.
function ReferenceGiven({ request }: { request: ConceptRequestRow }) {
  const files = useConceptReferenceFiles(request.reference_asset_ids.length ? request.reference_asset_ids : null);
  return (
    <div className="ref-given">
      {(files.data ?? []).length > 0 && (
        <ul className="ref-files">
          {(files.data ?? []).map((f) => (
            <li key={f.id}>
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL */}
              {f.mimeType.startsWith("image/") && f.url ? <img src={f.url} alt="" /> : <span className="ref-pdf">PDF</span>}
              {f.url ? (
                <a className="ref-name" href={f.url} target="_blank" rel="noreferrer">
                  {f.filename}
                </a>
              ) : (
                <span className="ref-name">{f.filename}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="ref-note">
        <b>Frank&rsquo;s note</b>
        {request.reference_note ?? "None was written."}
      </p>
    </div>
  );
}

// Concepts: the written-up, a list beside the one picked in full. Tick
// several to add them together; Regenerate All Thumbs-Down as before.
function ConceptsStage({ projectId, concepts, teamUserIds }: { projectId: string; concepts: ConceptRow[]; teamUserIds: string[] }) {
  const add = useAddConceptsToPlanner(projectId, teamUserIds);
  const regenerate = useRegenerateConcept(projectId);
  const [openId, setOpenId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [redoing, setRedoing] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const sorted = [...concepts].sort((a, b) => (a.slot_date ?? "9").localeCompare(b.slot_date ?? "9") || a.position - b.position);
  const current = sorted.find((c) => c.id === openId) ?? sorted[0] ?? null;
  const picked = sorted.filter((c) => selected.has(c.id));
  const disliked = sorted.filter((c) => c.rating === -1);
  const addThese = (list: ConceptRow[]) =>
    add.mutate(list, {
      onSuccess: (n) => {
        setSelected(new Set());
        setNote(`${n} added to the Table at Concept.`);
      },
    });

  if (!sorted.length) {
    return (
      <section className="stage-panel" role="tabpanel" aria-label="Concepts">
        {note && <p className="concept-hint">{note}</p>}
        <div className="empty stage-empty">
          <b>No concepts waiting</b>
          <span>Write up ideas you like and they show here, ready to add to the Table.</span>
        </div>
      </section>
    );
  }
  return (
    <section className="stage-panel" role="tabpanel" aria-label="Concepts">
      <div className="concept-bar stage-bar">
        <button type="button" className="btn primary sm" disabled={!picked.length || add.isPending} onClick={() => addThese(picked)}>
          {add.isPending ? "Adding…" : `Add Ticked to Table${picked.length ? ` (${picked.length})` : ""}`}
        </button>
        <button
          type="button"
          className="btn sm"
          disabled={!disliked.length || redoing}
          onClick={async () => {
            setRedoing(true);
            setNote(null);
            let done = 0;
            // Two at a time, so a batch doesn't crowd the AI provider.
            for (let i = 0; i < disliked.length; i += 2) {
              const results = await Promise.allSettled(disliked.slice(i, i + 2).map((c) => regenerate.mutateAsync({ conceptId: c.id })));
              done += results.filter((r) => r.status === "fulfilled").length;
            }
            setRedoing(false);
            setNote(`${done} of ${disliked.length} regenerated.`);
          }}
        >
          {redoing ? "Regenerating…" : `Regenerate All Thumbs-Down${disliked.length ? ` (${disliked.length})` : ""}`}
        </button>
        {note && <span className="concept-hint">{note}</span>}
      </div>
      {add.error && <p className="autherr">{errorMessage(add.error, "Couldn't add them")}</p>}
      <div className="concept-split">
        <ul className="concept-list" aria-label="Concepts">
          {sorted.map((c) => (
            <li key={c.id} className={`concept-li${current?.id === c.id ? " on" : ""}`}>
              <input
                type="checkbox"
                aria-label={`Tick ${c.title}`}
                checked={selected.has(c.id)}
                onChange={(e) =>
                  setSelected((set) => {
                    const next = new Set(set);
                    if (e.target.checked) next.add(c.id);
                    else next.delete(c.id);
                    return next;
                  })
                }
              />
              <button type="button" className="concept-li-b" aria-current={current?.id === c.id} onClick={() => setOpenId(c.id)}>
                <span className="concept-when">{conceptWhen(c)}</span>
                <b>{c.title}</b>
                <span className="concept-li-tags">
                  {c.critic.score != null && <span className={`tag ${c.critic.verdict === "rework" ? "amber" : "green"}`}>{c.critic.score}/10</span>}
                  {c.rating === 1 && <span className="tag green">Thumbs up</span>}
                  {c.rating === -1 && <span className="tag amber">Thumbs down</span>}
                  {c.edited_at && <span className="tag blue">Edited</span>}
                  {c.regenerated_from && <span className="tag blue">Regenerated</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {current && (
          <ConceptCard key={current.id} concept={current} projectId={projectId} adding={add.isPending} onAdd={() => addThese([current])} />
        )}
      </div>
    </section>
  );
}

// In the Table: what's become a post, newest first, a record.
function TableStage({ added }: { added: ConceptRow[] }) {
  if (!added.length) {
    return (
      <section className="stage-panel" role="tabpanel" aria-label="In the Table">
        <div className="empty stage-empty">
          <b>Nothing added yet</b>
          <span>Concepts you add to the Table show here, with a link to their post.</span>
        </div>
      </section>
    );
  }
  return (
    <section className="stage-panel" role="tabpanel" aria-label="In the Table">
      <ul className="added-list">
        {added.map((c) => {
          const by = c.added_by ? (c.names[c.added_by] ?? null) : null;
          const on = c.added_at ? new Date(c.added_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : null;
          return (
            <li key={c.id}>
              <span className="concept-when">{conceptWhen(c)}</span>
              <b>{c.title}</b>
              <span className="added-by">
                Added{by ? ` by ${by}` : ""}
                {on ? ` on ${on}` : ""}
              </span>
              <Link href={`/creatives/${c.creative_id}?from=concepts`}>Open the post</Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// Saved Ideas (phase182, decided directly): a folder for each person on the
// project, everyone's open to all. Ideas are written up from here; concepts
// rated, edited, regenerated and added to the Table. Unsave is the folder's
// owner's, or an Owner's or Admin's.
function SavedStage({ projectId, teamUserIds, isAdmin }: { projectId: string; teamUserIds: string[]; isAdmin: boolean }) {
  const saved = useSavedIdeas(projectId);
  const { data: me } = useCurrentUser();
  const add = useAddConceptsToPlanner(projectId, teamUserIds);
  const [folder, setFolder] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // The saved concept open beside the list (direct instruction, 7 Dec 2026:
  // as on Concepts).
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = saved.data ?? [];
  if (!rows.length) {
    return (
      <section className="stage-panel" role="tabpanel" aria-label="Saved">
        <div className="empty stage-empty">
          <b>Nothing saved</b>
          <span>
            Press Save on an idea or a concept to set it aside for later. It leaves Ideas or Concepts and waits here, in your own
            folder, until you write it up, add it to the Table or Unsave it.
          </span>
        </div>
      </section>
    );
  }
  const folders = [...new Set(rows.map((c) => c.saved_by ?? ""))]
    .map((id) => ({ id, name: rows[0].names[id] ?? "Someone", count: rows.filter((c) => (c.saved_by ?? "") === id).length }))
    .sort((a, b) => (a.id === me?.id ? -1 : b.id === me?.id ? 1 : a.name.localeCompare(b.name)));
  // Your own open first, or the first there is.
  const open = folders.find((f) => f.id === folder) ?? folders[0];
  const items = rows.filter((c) => (c.saved_by ?? "") === open.id);
  const canUnsave = isAdmin || open.id === me?.id;
  const ideas = items.filter((c) => c.state !== "written");
  const written = items.filter((c) => c.state === "written");
  return (
    <section className="stage-panel saved-ideas" role="tabpanel" aria-label="Saved">
      {/* What Saved is (reported directly, 7 Dec 2026: it wasn't clear). */}
      <p className="sub saved-what">
        Ideas and concepts set aside for later, each person&rsquo;s in their own folder; the team can open every folder. Write up a
        saved idea or add a saved concept to the Table from here. Unsave puts it back in Ideas or Concepts; only its owner, an
        Owner or an Admin can.
      </p>
      <div className="chips saved-folders" role="group" aria-label="Folders">
        {folders.map((f) => (
          <button
            key={f.id}
            type="button"
            className="chip"
            aria-pressed={f.id === open.id}
            onClick={() => {
              setFolder(f.id);
              setNote(null);
            }}
          >
            {f.name} · {f.count}
          </button>
        ))}
      </div>
      {note && <p className="concept-hint">{note}</p>}
      {add.error && <p className="autherr">{errorMessage(add.error, "Couldn't add it")}</p>}
      {ideas.length > 0 && (
        <>
          <h2 className="concept-sub">Ideas</h2>
          <div className="idea-grid">
            {ideas.map((c) => (
              <IdeaCard key={c.id} idea={c} projectId={projectId} inFolder canUnsave={canUnsave} />
            ))}
          </div>
        </>
      )}
      {written.length > 0 && (
        <>
          <h2 className="concept-sub">Concepts</h2>
          {/* A list beside the one open in full, as on Concepts (direct
              instruction, 7 Dec 2026: balanced, not one card stretched or
              squeezed). */}
          {(() => {
            const current = written.find((c) => c.id === openId) ?? written[0];
            return (
              <div className="concept-split">
                <ul className="concept-list" aria-label="Saved concepts">
                  {written.map((c) => (
                    <li key={c.id} className={`concept-li${current.id === c.id ? " on" : ""}`}>
                      <button type="button" className="concept-li-b" aria-current={current.id === c.id} onClick={() => setOpenId(c.id)}>
                        <span className="concept-when">{conceptWhen(c)}</span>
                        <b>{c.title}</b>
                        <span className="concept-li-tags">
                          {c.critic.score != null && <span className={`tag ${c.critic.verdict === "rework" ? "amber" : "green"}`}>{c.critic.score}/10</span>}
                          {c.rating === 1 && <span className="tag green">Thumbs up</span>}
                          {c.rating === -1 && <span className="tag amber">Thumbs down</span>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <ConceptCard
                  key={current.id}
                  concept={current}
                  projectId={projectId}
                  inFolder
                  canUnsave={canUnsave}
                  adding={add.isPending}
                  onAdd={() => add.mutate([current], { onSuccess: () => setNote(`“${current.title}” added to the Table at Concept.`) })}
                />
              </div>
            );
          })()}
        </>
      )}
    </section>
  );
}
