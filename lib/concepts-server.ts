import type { SupabaseClient } from "@supabase/supabase-js";
import { clientContext } from "@/lib/ai/client-context";
import { KNOWLEDGE_SECTIONS, RULES_KEYS, isPendingNote } from "@/lib/knowledge-sections";
import { conceptGateMissing } from "@/lib/concept-gate";
import { conceptsAllowed } from "@/lib/plans";
import { houseStyle } from "@/lib/house-style";
import { resolveRules, writingRules, type ProofreadRuleRow } from "@/lib/proofread-rules";
import { filledFields, STRATEGY_SELECT } from "@/lib/monthly-strategy";
import { formatById } from "@/lib/formats";
import { runAiTask } from "@/lib/ai/run-ai-task";
import {
  CONCEPT_PLATFORMS,
  WRITE_BATCH,
  criticPrompt,
  parseCritic,
  parseWritten,
  untraceable,
  writePrompt,
  type ConceptContext,
  type CriticResult,
  type PlanSlot,
  type WrittenConcept,
} from "@/lib/concepts";

const SECTION_LABELS: Record<string, string> = Object.fromEntries(KNOWLEDGE_SECTIONS.map((s) => [s.key, s.label]));
const NIL = "00000000-0000-0000-0000-000000000000";

export type ConceptSetup =
  | { error: string; status: number; missing?: string[] }
  | {
      ctx: ConceptContext;
      client: { id: string; name: string; agency_id: string };
      projectId: string;
      proofIds: string[];
      proof: ConceptContext["proof"];
      // The client's Knowledge files (phase193), for planning to read.
      knowledgeFiles: Record<string, unknown>[];
    };

// Everything a concept is written from (phase176), read as the caller: the
// planner and its client, who may (the team, on Agency and Enterprise), the
// gate, and the brand brain. Shared by generating and regenerating, so both
// read the brand the same way.
export async function conceptSetup(
  supabase: SupabaseClient,
  userId: string,
  input: { projectId: string; month: string | null; date: string | null; platforms: string[]; idea: string | null; reference?: string | null },
): Promise<ConceptSetup> {
  // A Content Planner's concepts (decided directly); its client's brand.
  const { data: project } = await supabase
    .from("projects")
    .select("id, delivery, archived_at, clients(id, name, agency_id)")
    .eq("id", input.projectId)
    .maybeSingle();
  const client = project?.clients as { id: string; name: string; agency_id: string } | null | undefined;
  if (!project || !client) return { error: "This planner isn't available", status: 404 };
  if (project.delivery !== "scheduled" || project.archived_at) return { error: "Concepts are for a Content Planner that isn't archived", status: 400 };
  const [{ data: membership }, { data: agency }] = await Promise.all([
    supabase.from("memberships").select("client_id").eq("agency_id", client.agency_id).eq("user_id", userId).is("removed_at", null).maybeSingle(),
    supabase.from("agencies").select("plan").eq("id", client.agency_id).maybeSingle(),
  ]);
  if (!membership || membership.client_id !== null) return { error: "Staff access required", status: 403 };
  if (!conceptsAllowed(agency?.plan as string | undefined)) return { error: "The concept generator is on the Agency and Enterprise plans", status: 403 };

  const { month, date } = input;
  const days = month ? monthDaysOf(month) : [date!];
  const strategyMonth = month ?? `${date!.slice(0, 8)}01`;
  const [knowledge, settings, ruleRows, levers, strategy, projects, rated] = await Promise.all([
    supabase.from("knowledge_entries").select("section, kind, title, body, asset_id").eq("client_id", client.id).order("created_at"),
    supabase.from("agency_settings").select("house_style").eq("agency_id", client.agency_id).maybeSingle(),
    supabase.from("proofread_rules").select("id, kind, rule_key, body, from_word, to_word, enabled, options, created_at").eq("agency_id", client.agency_id),
    // The workspace's own (phase177); a person can be on more than one.
    supabase.from("framework_levers").select("id, name, framework, definition, applications, examples").eq("agency_id", client.agency_id).eq("active", true).order("framework").order("position"),
    supabase
      .from("client_monthly_strategies")
      .select(STRATEGY_SELECT)
      .eq("client_id", client.id)
      .eq("month", strategyMonth)
      .maybeSingle(),
    supabase.from("projects").select("id").eq("client_id", client.id).is("archived_at", null),
    // The team's recent verdicts on this client's concepts (phase178).
    supabase
      .from("concepts")
      .select("title, rating, tags, note, creative_id, chain, state")
      .eq("client_id", client.id)
      .or("rating.not.is.null,note.not.is.null,creative_id.not.is.null")
      .order("updated_at", { ascending: false })
      .limit(20),
  ]);
  if (knowledge.error) return { error: "Couldn't load this client's Knowledge", status: 500 };
  const entries = knowledge.data ?? [];
  const missing = conceptGateMissing(entries);
  if (missing.length) {
    return { error: `Write in ${missing.map((k) => SECTION_LABELS[k] ?? k).join(", ")} in Discovery first`, status: 409, missing };
  }

  // What's already planned on these days, in the client's projects.
  const projectIds = (projects.data ?? []).map((p) => p.id as string);
  const { data: plannedRows } = projectIds.length
    ? await supabase
        .from("creatives")
        .select("name, scheduled_at")
        .in("project_id", projectIds)
        .is("archived_at", null)
        .gte("scheduled_at", `${days[0]}T00:00:00Z`)
        .lte("scheduled_at", `${days[days.length - 1]}T23:59:59Z`)
    : { data: [] as { name: string; scheduled_at: string }[] };
  const { otherPosts, clientFeedback } = await clientContext(supabase, client.id, NIL);

  const written = entries.filter((e) => e.kind === "text" && e.body?.trim() && !isPendingNote(e));
  const proof = written
    .filter((e) => e.section === "proof_bank")
    .map((e, i) => ({ id: `P${i + 1}`, claim: (e.title as string) ?? "", source: e.body as string }));
  const platforms = CONCEPT_PLATFORMS.filter((p) => input.platforms.includes(p.key));
  const ctx: ConceptContext = {
    clientName: client.name,
    when: month
      ? new Date(`${month}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })
      : new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
    days,
    platforms: platforms.map((p) => ({ key: p.key, label: p.label, formats: p.formats.map((id) => ({ id, label: formatById(id)?.label ?? id })) })),
    knowledge: written
      .filter((e) => e.section !== "proof_bank" && !RULES_KEYS.includes(e.section))
      .map((e) => ({ section: SECTION_LABELS[e.section as string] ?? (e.section as string), title: (e.title as string) ?? "", body: e.body as string })),
    proof,
    // The client's Rules, all three sections (phase217, were Client Rules).
    rules: written.filter((e) => RULES_KEYS.includes(e.section)).map((e) => `${e.title}: ${e.body}`),
    houseStyle: houseStyle(settings.data?.house_style as string | null | undefined),
    writingRules: writingRules(resolveRules((ruleRows.data ?? []) as ProofreadRuleRow[])),
    levers: (levers.data ?? []).map((l) => ({ id: l.id as string, name: l.name as string, framework: l.framework as string, definition: l.definition as string, applications: l.applications as string | null, examples: l.examples as string | null })),
    strategy: filledFields(strategy.data).map((f) => `${f.label}: ${f.value}`).join("\n") || null,
    planned: (plannedRows ?? []).map((p) => ({ date: (p.scheduled_at as string).slice(0, 10), name: p.name as string })),
    approvedPosts: otherPosts.map((p) => ({ name: p.name, text: p.copy.map((c) => `${c.label}: ${c.text}`).join(" | ") })),
    clientFeedback: clientFeedback.map((f) => ({ post: f.post, body: f.body })),
    idea: input.idea,
    reference: input.reference ?? null,
    teamFeedback: (rated.data ?? []).map((r) => ({
      title: r.title as string,
      verdict: r.creative_id
        ? "added to the planner"
        : r.state === "dismissed"
          ? "idea dismissed"
          : r.rating === 1
            ? "liked"
            : r.rating === -1
              ? "disliked"
              : "noted",
      tags: (r.tags as string[] | null) ?? [],
      note: (r.note as string | null) ?? null,
      levers: ((r.chain as { levers?: string[] } | null)?.levers ?? []).join(" + "),
    })),
  };
  return {
    ctx,
    client,
    projectId: project.id as string,
    proofIds: proof.map((p) => p.id),
    proof,
    knowledgeFiles: entries.filter((e) => e.kind === "file" && e.asset_id),
  };
}

function monthDaysOf(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${month.slice(0, 8)}${String(i + 1).padStart(2, "0")}`);
}

// Writing up slots (phase179: the OK'd ideas, or a regenerate): in batches
// side by side, then the critic by the same batches, every call counted. A
// critic that fails leaves a concept unscored rather than lost. Claims are
// checked against the Proof Bank again here.
export async function writeSlots(
  supabase: SupabaseClient,
  userId: string,
  agencyId: string,
  ctx: ConceptContext,
  proof: ConceptContext["proof"],
  slots: PlanSlot[],
  rework?: { previous: string; feedback: string },
): Promise<{ error: string; status: number } | { written: { slot: PlanSlot; fields: Record<string, unknown> }[] }> {
  const batches: PlanSlot[][] = [];
  for (let i = 0; i < slots.length; i += WRITE_BATCH) batches.push(slots.slice(i, i + WRITE_BATCH));
  const writes = await Promise.all(
    batches.map(async (batch) => {
      const r = await runAiTask(supabase, agencyId, userId, "concept_write", writePrompt(ctx, batch, rework));
      if (!r.ok) return { error: r.error, status: r.status };
      const concepts = parseWritten(r.text ?? "", batch.length);
      return concepts ? { concepts } : { error: "Frank's concepts didn't come back in a form it could use. Try again.", status: 502 };
    }),
  );
  const failed = writes.find((w) => "error" in w) as { error: string; status: number } | undefined;
  if (failed) return failed;
  const pairs = batches.map((batch, b) => batch.map((slot, i) => ({ slot, concept: (writes[b] as { concepts: WrittenConcept[] }).concepts[i] })));
  const critics = await Promise.all(
    pairs.map(async (batch) => {
      const r = await runAiTask(supabase, agencyId, userId, "concept_critic", criticPrompt(ctx, batch));
      return r.ok ? parseCritic(r.text ?? "", batch.length) : null;
    }),
  );
  const proofIds = proof.map((p) => p.id);
  return {
    written: pairs.flatMap((batch, b) =>
      batch.map(({ slot, concept }, i) => {
        const critic: CriticResult | null = critics[b]?.[i] ?? null;
        const invented = untraceable(concept.claims, proofIds);
        return {
          slot,
          fields: {
            title: concept.title,
            visual_concept: concept.visualConcept,
            text_on_image: concept.textOnImage,
            copy_options: concept.copy,
            approach_notes: concept.approachNotes,
            claims: concept.claims.map((cl) => ({ claim: cl.claim, source: cl.source, proof: proof.find((p) => p.id === cl.source.trim().toUpperCase()) ?? null })),
            critic: critic
              ? { ...critic, flags: [...critic.flags, ...invented.map((c) => `Not in the Proof Bank: ${c}`)], verdict: invented.length ? "rework" : critic.verdict }
              : { score: null, verdict: invented.length ? "rework" : null, reasoning: "The critic didn't answer this time.", notes: {}, flags: invented.map((c) => `Not in the Proof Bank: ${c}`) },
          },
        };
      }),
    ),
  };
}

// A stored concept's slot, from its row and chain.
export function slotOf(row: Record<string, unknown>, ctx: ConceptContext): PlanSlot {
  const chain = (row.chain ?? {}) as Record<string, unknown>;
  return {
    title: (row.title as string) ?? undefined,
    date: (row.slot_date as string) ?? ctx.days[0],
    time: (row.slot_time as string) ?? "10:00",
    platform: (row.platform as string) ?? ctx.platforms[0]?.key ?? "instagram",
    format: (row.format as string) ?? ctx.platforms[0]?.formats[0]?.id ?? "ig_feed",
    feature: String(chain.feature ?? ""),
    wiifm: String(chain.wiifm ?? ""),
    bucket: String(chain.bucket ?? ""),
    levers: Array.isArray(chain.levers) ? (chain.levers as string[]) : [],
    funnel: String(chain.funnel ?? "awareness"),
    dateHook: (chain.dateHook as string | null) ?? null,
    angle: String(chain.angle ?? ""),
  };
}

// A planned slot's chain, as stored on its concept.
export function chainOf(slot: PlanSlot) {
  return {
    feature: slot.feature,
    wiifm: slot.wiifm,
    bucket: slot.bucket,
    levers: slot.levers,
    funnel: slot.funnel,
    dateHook: slot.dateHook,
    angle: slot.angle,
  };
}
