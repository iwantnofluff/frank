import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runAiTask } from "@/lib/ai/run-ai-task";
import { monthLabel } from "@/lib/monthly-strategy";
import { chainOf, conceptSetup } from "@/lib/concepts-server";
import { CONCEPT_PLATFORMS, MAX_CONCEPTS, parsePlan, planPrompt } from "@/lib/concepts";

// One planning call, for up to a month of ideas.
export const maxDuration = 120;


// The concept generator (phase176, its build brief). The team's only, on
// Agency and Enterprise, once Discovery has what it needs (the gate). The
// brand is read here, as the caller, never taken from the page. Suggest
// plans the ideas only (phase179, decided directly): each a slot with its
// chain and a short idea, to OK, hold or dismiss; Write Up OK'd
// (concepts/write) writes the OK'd ones in full, with the critic. Every call
// through runAiTask, counted. The request and its ideas are kept.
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
  const { ctx, client } = setup;
  const project = { id: setup.projectId };

  // 1. Plan.
  const planned = await runAiTask(supabase, client.agency_id as string, user.id, "concept_plan", planPrompt(ctx, quantity));
  if (!planned.ok) return NextResponse.json({ error: planned.error }, { status: planned.status });
  const plan = parsePlan(planned.text ?? "", ctx);
  if (!plan || !plan.slots.length) return NextResponse.json({ error: "Frank's plan didn't come back in a form it could use. Try again." }, { status: 502 });
  const slots = plan.slots.slice(0, quantity);

  // Kept as the caller: the request, and each slot as an idea (phase179,
  // decided directly: ideas first; only the OK'd are written up).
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
  if (reqError || !req) return NextResponse.json({ error: "Couldn't save the ideas" }, { status: 500 });
  const rows = slots.map((slot, i) => ({
    request_id: req.id,
    client_id: client.id,
    position: i,
    slot_date: slot.date,
    slot_time: slot.time,
    platform: slot.platform,
    format: slot.format,
    title: slot.title || "Untitled idea",
    chain: chainOf(slot),
    state: "idea",
  }));
  const { error: rowsError } = await supabase.from("concepts").insert(rows);
  if (rowsError) return NextResponse.json({ error: "Couldn't save the ideas" }, { status: 500 });
  return NextResponse.json({ requestId: req.id, count: rows.length, dates: plan.dates, monthLabel: month ? monthLabel(month) : null });
}
