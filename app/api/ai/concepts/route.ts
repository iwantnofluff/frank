import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runAiTask } from "@/lib/ai/run-ai-task";
import { monthLabel } from "@/lib/monthly-strategy";
import { conceptSetup } from "@/lib/concepts-server";
import {
  CONCEPT_PLATFORMS,
  MAX_CONCEPTS,
  WRITE_BATCH,
  criticPrompt,
  parseCritic,
  parsePlan,
  parseWritten,
  planPrompt,
  untraceable,
  writePrompt,
  type CriticResult,
  type PlanSlot,
  type WrittenConcept,
} from "@/lib/concepts";

// Three steps and several calls for a month of concepts.
export const maxDuration = 300;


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

  const setup = await conceptSetup(supabase, user.id, { projectId: body.projectId, month, date, platforms: platforms.map((p) => p.key), idea });
  if ("error" in setup) return NextResponse.json({ error: setup.error, ...(setup.missing ? { missing: setup.missing } : {}) }, { status: setup.status });
  const { ctx, client, proof } = setup;
  const project = { id: setup.projectId };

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
