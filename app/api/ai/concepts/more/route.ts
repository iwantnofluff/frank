import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runAiTask } from "@/lib/ai/run-ai-task";
import { chainOf, conceptSetup } from "@/lib/concepts-server";
import { parsePlan, planPrompt } from "@/lib/concepts";

export const maxDuration = 120;

// More Ideas (phase179, decided directly: dismissed ideas aren't replaced
// until asked): new ideas for a request, one for each dismissed idea not
// replaced yet, unlike the ideas kept and avoiding what made the dismissed
// ones wrong. One planning call, counted. The dismissed ones are then
// marked replaced, so each is replaced once.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { requestId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  if (!body.requestId) return NextResponse.json({ error: "Pick a set of ideas" }, { status: 400 });
  const { data: req } = await supabase.from("concept_requests").select("id, client_id, project_id, month, on_date, platforms, idea, reference_note").eq("id", body.requestId).maybeSingle();
  if (!req?.project_id) return NextResponse.json({ error: "These ideas' planner isn't available" }, { status: 404 });
  const { data: rows } = await supabase
    .from("concepts")
    .select("id, title, state, tags, note, chain, position, replaced_at")
    .eq("request_id", req.id)
    .is("replaced_at", null);
  const dismissed = (rows ?? []).filter((r) => r.state === "dismissed");
  if (!dismissed.length) return NextResponse.json({ error: "Dismiss an idea first; More Ideas replaces dismissed ones" }, { status: 409 });
  const kept = (rows ?? []).filter((r) => r.state !== "dismissed");

  const setup = await conceptSetup(supabase, user.id, {
    projectId: req.project_id as string,
    month: (req.month as string | null) ?? null,
    date: (req.on_date as string | null) ?? null,
    platforms: (req.platforms as string[]) ?? [],
    idea: (req.idea as string | null) ?? null,
    // The note of what the request was given to build on (phase193).
    reference: (req.reference_note as string | null) ?? null,
  });
  if ("error" in setup) return NextResponse.json({ error: setup.error }, { status: setup.status });
  const line = (r: Record<string, unknown>) => `${r.title}: ${(r.chain as { angle?: string } | null)?.angle ?? ""}`;
  const planned = await runAiTask(
    supabase,
    setup.client.agency_id,
    user.id,
    "concept_plan",
    planPrompt(setup.ctx, dismissed.length, {
      kept: kept.map(line),
      dismissed: dismissed.map((r) => `${line(r)}${(r.tags as string[])?.length ? ` (${(r.tags as string[]).join(", ")})` : ""}${r.note ? `. Note: ${r.note}` : ""}`),
    }),
  );
  if (!planned.ok) return NextResponse.json({ error: planned.error }, { status: planned.status });
  const plan = parsePlan(planned.text ?? "", setup.ctx);
  if (!plan?.slots.length) return NextResponse.json({ error: "Frank's ideas didn't come back in a form it could use. Try again." }, { status: 502 });
  const last = Math.max(0, ...(rows ?? []).map((r) => r.position as number));
  const slots = plan.slots.slice(0, dismissed.length);
  const { error } = await supabase.from("concepts").insert(
    slots.map((slot, i) => ({
      request_id: req.id,
      client_id: req.client_id,
      position: last + 1 + i,
      slot_date: slot.date,
      slot_time: slot.time,
      platform: slot.platform,
      format: slot.format,
      title: slot.title || "Untitled idea",
      chain: chainOf(slot),
      state: "idea",
    })),
  );
  if (error) return NextResponse.json({ error: "Couldn't save the new ideas" }, { status: 500 });
  await supabase
    .from("concepts")
    .update({ replaced_at: new Date().toISOString() })
    .in("id", dismissed.map((r) => r.id as string));
  return NextResponse.json({ added: slots.length });
}
