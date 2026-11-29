"use client";

import { use, useMemo, useState } from "react";
import Link from "next/link";
import { useClientDetail } from "@/hooks/use-client";
import { useProjects } from "@/hooks/use-projects";
import { useIsStaff } from "@/hooks/use-is-staff";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useKnowledgeEntries } from "@/hooks/use-knowledge-entries";
import { useClientPreferences } from "@/hooks/use-client-preferences";
import { useCreatives } from "@/hooks/use-creatives";
import { useConceptRequests, useGenerateConcepts, type ConceptRequestRow, type ConceptRow } from "@/hooks/use-concepts";
import { conceptsAllowed } from "@/lib/plans";
import { conceptGateMissing } from "@/lib/concept-gate";
import { KNOWLEDGE_SECTIONS } from "@/lib/knowledge-sections";
import { CONCEPT_PLATFORMS, MAX_CONCEPTS } from "@/lib/concepts";
import { formatById } from "@/lib/formats";
import { monthLabel } from "@/lib/monthly-strategy";
import { DateField } from "@/components/ui/DateField";
import { errorMessage } from "@/lib/errors";

// The concept generator (phase176, its build brief): ask for a number of
// concepts for a month or a date, on chosen platforms, for one of the
// client's Content Planners; Frank plans, writes and checks them, and they
// show as cards with the chain each was built through and the critic's
// verdict. The team's only, on Agency and Enterprise, once Discovery has
// what it needs. Nothing is added to Frank by itself.
const monthOptions = () => {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
    return d.toISOString().slice(0, 10);
  });
};

export default function ConceptsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: client } = useClientDetail(id);
  const { data: agency } = useMyAgency();
  const { isStaff, isPending: staffPending } = useIsStaff();
  const { data: entries, isPending: entriesPending } = useKnowledgeEntries(id);
  const { data: projects } = useProjects(id);
  const { data: prefs } = useClientPreferences(id);
  const requests = useConceptRequests(isStaff ? id : null);
  const generate = useGenerateConcepts(id);

  const planners = useMemo(() => (projects ?? []).filter((p) => p.delivery === "scheduled" && !p.archived_at), [projects]);
  const months = useMemo(() => monthOptions(), []);
  const [timing, setTiming] = useState<"month" | "date">("month");
  const [month, setMonth] = useState(months[0]);
  const [date, setDate] = useState("");
  const [quantity, setQuantity] = useState(8);
  const [platforms, setPlatforms] = useState<string[]>(["instagram"]);
  const [projectId, setProjectId] = useState<string>("");
  const [idea, setIdea] = useState("");
  const planner = projectId || planners[0]?.id || "";
  const { data: plannerPosts } = useCreatives(planner);

  if (staffPending || !agency) return <div className="pad" />;
  if (!isStaff) {
    return (
      <div className="pad">
        <div className="empty">
          <b>Concepts are your agency&rsquo;s</b>
        </div>
      </div>
    );
  }
  if (!conceptsAllowed(agency.plan)) {
    return (
      <div className="pad narrow">
        <h1 className="h1">Concepts</h1>
        <p className="sub">The concept generator is on the Agency and Enterprise plans. See Workspace Settings → Billing → Plans.</p>
      </div>
    );
  }
  const missing = entriesPending ? [] : conceptGateMissing(entries ?? []);
  const label = (key: string) => KNOWLEDGE_SECTIONS.find((s) => s.key === key)?.label ?? key;

  // A hint for a month, never a choice (the brief): the contract's posts a
  // month, less those already planned in the chosen planner that month.
  const planned = timing === "month" ? (plannerPosts ?? []).filter((c) => !c.archived_at && c.scheduled_at?.slice(0, 7) === month.slice(0, 7)).length : 0;
  const contracted = prefs?.contracted_posts_per_month ?? null;
  const suggested = contracted ? Math.max(0, contracted - planned) : null;
  const canGenerate =
    !missing.length && platforms.length > 0 && quantity >= 1 && quantity <= (timing === "date" ? 3 : MAX_CONCEPTS) && (timing === "month" || !!date) && !generate.isPending;

  return (
    <div className="pad concepts">
      <div className="pageh">
        <h1 className="h1">Concepts</h1>
        <p className="sub">
          {client?.name ?? "This client"}: Frank plans, writes and checks post concepts from the brand&rsquo;s Discovery, strategy and
          house style. Nothing is added to a planner until you choose to.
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
                <Link href={`/clients/${id}/settings/knowledge#kb-${key}`}>{label(key)}</Link>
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
            clientId: id,
            projectId: planner || null,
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
          <div className="field">
            <label htmlFor="cPlanner">For</label>
            <select id="cPlanner" className="bin one" value={planner} onChange={(e) => setProjectId(e.target.value)}>
              {planners.length === 0 && <option value="">No Content Planner yet</option>}
              {planners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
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
          <textarea id="cIdea" className="bin" rows={2} maxLength={2000} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="Something about our coaches for Diwali" />
        </div>
        {generate.error && <p className="autherr">{errorMessage(generate.error, "Couldn't suggest concepts")}</p>}
        <div className="concept-acts">
          <button type="submit" className="btn primary" disabled={!canGenerate}>
            {generate.isPending ? "Frank is working…" : `Suggest ${quantity} Concept${quantity === 1 ? "" : "s"}`}
          </button>
          {generate.isPending && (
            <span className="concept-hint ai-working">Planning, writing and checking them. This can take a minute or two.</span>
          )}
        </div>
      </form>

      {requests.isError && <p className="autherr">{errorMessage(requests.error, "Couldn't load the concepts")}</p>}
      {(requests.data ?? []).map((r, i) => (
        <RequestBlock key={r.id} request={r} open={i === 0} planners={planners} />
      ))}
    </div>
  );
}

function RequestBlock({ request, open, planners }: { request: ConceptRequestRow; open: boolean; planners: { id: string; name: string }[] }) {
  const [shown, setShown] = useState(open);
  const when = request.month ? monthLabel(request.month) : request.on_date ? new Date(`${request.on_date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
  const platforms = request.platforms.map((k) => CONCEPT_PLATFORMS.find((p) => p.key === k)?.label ?? k).join(", ");
  const planner = planners.find((p) => p.id === request.project_id)?.name;
  return (
    <section className="concept-req">
      <button type="button" className="concept-req-h" aria-expanded={shown} onClick={() => setShown((s) => !s)}>
        <b>
          {request.concepts.length} concept{request.concepts.length === 1 ? "" : "s"} for {when}
        </b>
        <span>
          {platforms}
          {planner ? ` · for ${planner}` : ""} · asked {new Date(request.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
        </span>
      </button>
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
          <div className="concept-grid">
            {request.concepts.map((c) => (
              <ConceptCard key={c.id} concept={c} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function ConceptCard({ concept: c }: { concept: ConceptRow }) {
  const day = c.slot_date ? new Date(`${c.slot_date}T00:00:00Z`) : null;
  const score = c.critic.score ?? null;
  const chain: [string, string | undefined | null][] = [
    ["Feature", c.chain.feature],
    ["WIIFM", c.chain.wiifm],
    ["Bucket", c.chain.bucket],
    ["Lever", c.chain.levers?.join(" + ")],
    ["Funnel", c.chain.funnel],
    ["Date", c.chain.dateHook],
  ];
  return (
    <article className="concept-card" aria-label={c.title}>
      <div className="concept-top">
        <span className="concept-when">
          {day ? day.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "No date"}
          {c.slot_time ? ` · ${c.slot_time}` : ""} · {formatById(c.format ?? "")?.label ?? c.format}
        </span>
        {score !== null && (
          <span className={`tag ${c.critic.verdict === "rework" ? "amber" : "green"}`} title="The critic's score">
            {score}/10{c.critic.verdict === "rework" ? " · Rework" : ""}
          </span>
        )}
      </div>
      <h3>{c.title}</h3>
      {c.visual_concept && (
        <div className="concept-part">
          <span className="concept-k">Visual Concept</span>
          <p>{c.visual_concept}</p>
        </div>
      )}
      <Options label="Text on Image" items={c.text_on_image} />
      <Options label="Caption" items={c.copy_options} />
      {c.approach_notes && (
        <div className="concept-part">
          <span className="concept-k">Approach</span>
          <p>{c.approach_notes}</p>
        </div>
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
    </article>
  );
}

function Options({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="concept-part">
      <span className="concept-k">{label}</span>
      <ol className="concept-opts">
        {items.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ol>
    </div>
  );
}
