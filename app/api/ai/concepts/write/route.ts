import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { conceptSetup, slotOf, writeSlots } from "@/lib/concepts-server";

export const maxDuration = 300;

// Write Up OK'd (phase179, decided directly): the OK'd ideas of one request,
// written in full in batches of four (the visual, three Text on Image and
// three caption options, the approach, claims), then scored by the critic;
// each becomes a written concept. Every call counted.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { conceptIds?: string[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const ids = Array.isArray(body.conceptIds) ? [...new Set(body.conceptIds.filter((x) => typeof x === "string"))].slice(0, 31) : [];
  if (!ids.length) return NextResponse.json({ error: "OK an idea first" }, { status: 400 });

  const { data: rows } = await supabase
    .from("concepts")
    .select("id, request_id, title, slot_date, slot_time, platform, format, chain, state, replaced_at")
    .in("id", ids)
    .order("position");
  const ready = (rows ?? []).filter((r) => r.state === "ok" && !r.replaced_at);
  if (!ready.length) return NextResponse.json({ error: "None of these ideas is OK'd and waiting" }, { status: 409 });
  if (new Set(ready.map((r) => r.request_id)).size > 1) return NextResponse.json({ error: "Write up one set of ideas at a time" }, { status: 400 });
  const { data: req } = await supabase.from("concept_requests").select("project_id, month, on_date, platforms, idea").eq("id", ready[0].request_id).maybeSingle();
  if (!req?.project_id) return NextResponse.json({ error: "These ideas' planner isn't available" }, { status: 404 });

  const setup = await conceptSetup(supabase, user.id, {
    projectId: req.project_id as string,
    month: (req.month as string | null) ?? null,
    date: (req.on_date as string | null) ?? null,
    platforms: (req.platforms as string[]) ?? [],
    idea: (req.idea as string | null) ?? null,
  });
  if ("error" in setup) return NextResponse.json({ error: setup.error }, { status: setup.status });

  const slots = ready.map((r) => slotOf(r, setup.ctx));
  const out = await writeSlots(supabase, user.id, setup.client.agency_id, setup.ctx, setup.proof, slots);
  if ("error" in out) return NextResponse.json({ error: out.error }, { status: out.status });

  // Each idea becomes its written concept, as the caller.
  let written = 0;
  for (const [i, r] of ready.entries()) {
    const { claims, critic, ...fields } = out.written[i].fields as Record<string, unknown>;
    const { data } = await supabase
      .from("concepts")
      .update({ ...fields, critic, chain: { ...((r.chain as object) ?? {}), claims }, state: "written", updated_at: new Date().toISOString() })
      .eq("id", r.id)
      .eq("state", "ok")
      .select("id");
    written += data?.length ?? 0;
  }
  if (written < ready.length) return NextResponse.json({ error: `${written} of ${ready.length} written up; the rest couldn't be saved` }, { status: 500 });
  return NextResponse.json({ written });
}
