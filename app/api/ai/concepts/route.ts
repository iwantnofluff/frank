import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runAiTask } from "@/lib/ai/run-ai-task";
import { clientContext } from "@/lib/ai/client-context";
import { KNOWLEDGE_SECTIONS, isPendingNote } from "@/lib/knowledge-sections";
import { conceptGateMissing } from "@/lib/concept-gate";
import { conceptsAllowed } from "@/lib/plans";
import { houseStyle } from "@/lib/house-style";
import { resolveRules, writingRules, type ProofreadRuleRow } from "@/lib/proofread-rules";
import { filledFields, monthLabel } from "@/lib/monthly-strategy";
import { formatById } from "@/lib/formats";
import {
  CONCEPT_PLATFORMS,
  MAX_CONCEPTS,
  WRITE_BATCH,
  criticPrompt,
  monthDays,
  parseCritic,
  parsePlan,
  parseWritten,
  planPrompt,
  untraceable,
  writePrompt,
  type ConceptContext,
  type CriticResult,
  type PlanSlot,
  type WrittenConcept,
} from "@/lib/concepts";

// Three steps and several calls for a month of concepts.
export const maxDuration = 300;

const SECTION_LABELS: Record<string, string> = Object.fromEntries(KNOWLEDGE_SECTIONS.map((s) => [s.key, s.label]));
const NIL = "00000000-0000-0000-0000-000000000000";

// The concept generator (phase176, its build brief). The team's only, on
// Agency and Enterprise, once Discovery has what it needs (the gate). The
// brand is read here, as the caller, never taken from the page. Plan, write
// (in batches, side by side), critic: every call through runAiTask, counted
// towards the limit (decided directly). The request and its concepts are
// kept, chosen or not.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { projectId?: string; month?: string; date?: string; quantity?: number; platforms?: string[]; idea?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const month = body.month?.match(/^\d{4}-\d{2}-01$/)?.[0] ?? null;
  const date = body.date?.match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ?? null;
  const quantity = Math.floor(Number(body.quantity));
  const platforms = CONCEPT_PLATFORMS.filter((p) => body.platforms?.includes(p.key));
  const idea = body.idea?.trim().slice(0, 2000) || null;
  if (!body.projectId) return NextResponse.json({ error: "Open a Content Planner first" }, { status: 400 });
  if (!month === !date) return NextResponse.json({ error: "Pick a month or a date" }, { status: 400 });
  if (!(quantity >= 1 && quantity <= MAX_CONCEPTS)) return NextResponse.json({ error: `Ask for 1 to ${MAX_CONCEPTS} concepts` }, { status: 400 });
  if (!platforms.length) return NextResponse.json({ error: "Pick at least one platform" }, { status: 400 });
  if (date && quantity > 3) return NextResponse.json({ error: "For one date, ask for 1 to 3 concepts" }, { status: 400 });

  // A Content Planner's concepts (decided directly); its client's brand.
  const { data: project } = await supabase
    .from("projects")
    .select("id, delivery, archived_at, clients(id, name, agency_id)")
    .eq("id", body.projectId)
    .maybeSingle();
  const client = project?.clients as { id: string; name: string; agency_id: string } | null | undefined;
  if (!project || !client) return NextResponse.json({ error: "This planner isn't available" }, { status: 404 });
  if (project.delivery !== "scheduled" || project.archived_at) {
    return NextResponse.json({ error: "Concepts are for a Content Planner that isn't archived" }, { status: 400 });
  }
  const [{ data: membership }, { data: agency }] = await Promise.all([
    supabase.from("memberships").select("client_id").eq("agency_id", client.agency_id).eq("user_id", user.id).is("removed_at", null).maybeSingle(),
    supabase.from("agencies").select("plan").eq("id", client.agency_id).maybeSingle(),
  ]);
  if (!membership || membership.client_id !== null) return NextResponse.json({ error: "Staff access required" }, { status: 403 });
  if (!conceptsAllowed(agency?.plan as string | undefined)) {
    return NextResponse.json({ error: "The concept generator is on the Agency and Enterprise plans" }, { status: 403 });
  }

  const days = month ? monthDays(month) : [date!];
  const strategyMonth = month ?? `${date!.slice(0, 8)}01`;
  const [knowledge, settings, ruleRows, levers, strategy, projects] = await Promise.all([
    supabase.from("knowledge_entries").select("section, kind, title, body").eq("client_id", client.id).order("created_at"),
    supabase.from("agency_settings").select("house_style").eq("agency_id", client.agency_id).maybeSingle(),
    supabase.from("proofread_rules").select("id, kind, rule_key, body, from_word, to_word, enabled, options, created_at").eq("agency_id", client.agency_id),
    // The workspace's own (phase177); a person can be on more than one.
    supabase.from("framework_levers").select("id, name, framework, definition").eq("agency_id", client.agency_id).eq("active", true).order("framework").order("position"),
    supabase
      .from("client_monthly_strategies")
      .select("objective, key_messages, themes, offers, key_dates, notes")
      .eq("client_id", client.id)
      .eq("month", strategyMonth)
      .maybeSingle(),
    supabase.from("projects").select("id").eq("client_id", client.id).is("archived_at", null),
  ]);
  if (knowledge.error) return NextResponse.json({ error: "Couldn't load this client's Knowledge" }, { status: 500 });
  const entries = knowledge.data ?? [];
  const missing = conceptGateMissing(entries);
  if (missing.length) {
    return NextResponse.json(
      { error: `Write in ${missing.map((k) => SECTION_LABELS[k] ?? k).join(", ")} in Discovery first`, missing },
      { status: 409 },
    );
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
  const ctx: ConceptContext = {
    clientName: client.name as string,
    when: month ? new Date(`${month}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
    days,
    platforms: platforms.map((p) => ({ key: p.key, label: p.label, formats: p.formats.map((id) => ({ id, label: formatById(id)?.label ?? id })) })),
    knowledge: written
      .filter((e) => e.section !== "proof_bank" && e.section !== "protected_terms")
      .map((e) => ({ section: SECTION_LABELS[e.section as string] ?? (e.section as string), title: (e.title as string) ?? "", body: e.body as string })),
    proof,
    rules: written.filter((e) => e.section === "protected_terms").map((e) => `${e.title}: ${e.body}`),
    houseStyle: houseStyle(settings.data?.house_style as string | null | undefined),
    writingRules: writingRules(resolveRules((ruleRows.data ?? []) as ProofreadRuleRow[])),
    levers: (levers.data ?? []).map((l) => ({ id: l.id as string, name: l.name as string, framework: l.framework as string, definition: l.definition as string })),
    strategy: filledFields(strategy.data).map((f) => `${f.label}: ${f.value}`).join("\n") || null,
    planned: (plannedRows ?? []).map((p) => ({ date: (p.scheduled_at as string).slice(0, 10), name: p.name as string })),
    approvedPosts: otherPosts.map((p) => ({ name: p.name, text: p.copy.map((c) => `${c.label}: ${c.text}`).join(" | ") })),
    clientFeedback: clientFeedback.map((f) => ({ post: f.post, body: f.body })),
    idea,
  };

  // 1. Plan.
  const planned = await runAiTask(supabase, client.agency_id as string, user.id, "concept_plan", planPrompt(ctx, quantity));
  if (!planned.ok) return NextResponse.json({ error: planned.error }, { status: planned.status });
  const plan = parsePlan(planned.text ?? "", ctx);
  if (!plan || !plan.slots.length) return NextResponse.json({ error: "Frank's plan didn't come back in a form it could use. Try again." }, { status: 502 });
  const slots = plan.slots.slice(0, quantity);

  // 2. Write, in batches side by side.
  const batches: PlanSlot[][] = [];
  for (let i = 0; i < slots.length; i += WRITE_BATCH) batches.push(slots.slice(i, i + WRITE_BATCH));
  const writes = await Promise.all(
    batches.map(async (batch) => {
      const r = await runAiTask(supabase, client.agency_id as string, user.id, "concept_write", writePrompt(ctx, batch));
      if (!r.ok) return { error: r };
      return { concepts: parseWritten(r.text ?? "", batch.length) };
    }),
  );
  const failed = writes.find((w) => "error" in w);
  if (failed && "error" in failed && failed.error) return NextResponse.json({ error: failed.error.error }, { status: failed.error.status });
  if (writes.some((w) => !("concepts" in w) || !w.concepts)) {
    return NextResponse.json({ error: "Frank's concepts didn't come back in a form it could use. Try again." }, { status: 502 });
  }
  const pairs = batches.map((batch, b) => batch.map((slot, i) => ({ slot, concept: (writes[b] as { concepts: WrittenConcept[] }).concepts[i] })));

  // 3. Critic, by the same batches. A critic that fails leaves the concepts
  // unscored rather than losing them.
  const critics = await Promise.all(
    pairs.map(async (batch) => {
      const r = await runAiTask(supabase, client.agency_id as string, user.id, "concept_critic", criticPrompt(ctx, batch));
      return r.ok ? parseCritic(r.text ?? "", batch.length) : null;
    }),
  );
  const proofIds = proof.map((p) => p.id);

  // Kept as the caller.
  const { data: req, error: reqError } = await supabase
    .from("concept_requests")
    .insert({
      client_id: client.id,
      project_id: project.id,
      month,
      on_date: date,
      quantity,
      platforms: platforms.map((p) => p.key),
      idea,
      dates: plan.dates,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (reqError || !req) return NextResponse.json({ error: "Couldn't save the concepts" }, { status: 500 });
  const rows = pairs.flatMap((batch, b) =>
    batch.map(({ slot, concept }, i) => {
      const critic: CriticResult | null = critics[b]?.[i] ?? null;
      const invented = untraceable(concept.claims, proofIds);
      return {
        request_id: req.id,
        client_id: client.id,
        position: b * WRITE_BATCH + i,
        slot_date: slot.date,
        slot_time: slot.time,
        platform: slot.platform,
        format: slot.format,
        title: concept.title,
        visual_concept: concept.visualConcept,
        text_on_image: concept.textOnImage,
        copy_options: concept.copy,
        approach_notes: concept.approachNotes,
        chain: {
          feature: slot.feature,
          wiifm: slot.wiifm,
          bucket: slot.bucket,
          levers: slot.levers,
          funnel: slot.funnel,
          dateHook: slot.dateHook,
          angle: slot.angle,
          claims: concept.claims.map((cl) => ({ claim: cl.claim, source: cl.source, proof: proof.find((p) => p.id === cl.source.trim().toUpperCase()) ?? null })),
        },
        critic: critic
          ? { ...critic, flags: [...critic.flags, ...invented.map((c) => `Not in the Proof Bank: ${c}`)], verdict: invented.length ? "rework" : critic.verdict }
          : { score: null, verdict: invented.length ? "rework" : null, reasoning: "The critic didn't answer this time.", notes: {}, flags: invented.map((c) => `Not in the Proof Bank: ${c}`) },
      };
    }),
  );
  const { error: rowsError } = await supabase.from("concepts").insert(rows);
  if (rowsError) return NextResponse.json({ error: "Couldn't save the concepts" }, { status: 500 });
  return NextResponse.json({ requestId: req.id, count: rows.length, dates: plan.dates, monthLabel: month ? monthLabel(month) : null });
}
