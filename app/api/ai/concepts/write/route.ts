import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { conceptSetup, slotOf, writeSlots } from "@/lib/concepts-server";

export const maxDuration = 300;

// Write Up OK'd (phase179, decided directly): OK'd ideas, or saved ones
// from a folder (phase182), written in full in batches of four (the visual, three Text on Image and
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
    .select("id, request_id, project_id, title, slot_date, slot_time, platform, format, chain, state, saved_at, replaced_at")
    .in("id", ids)
    .order("position");
  // OK'd ideas, or saved ones (phase182: written up from a folder).
  const ready = (rows ?? []).filter((r) => !r.replaced_at && (r.state === "ok" || (r.state === "idea" && r.saved_at)));
  if (!ready.length) return NextResponse.json({ error: "None of these ideas is waiting to be written up" }, { status: 409 });

  // By set: each read as its set asked. A saved idea whose set was deleted
  // is read from itself: its planner, its month and its platform.
  const groups = new Map<string, typeof ready>();
  for (const r of ready) {
    const key = (r.request_id as string | null) ?? `orphan:${r.id}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const results = new Map<string, Record<string, unknown>>();
  for (const [key, group] of groups) {
    const first = group[0];
    const { data: req } = key.startsWith("orphan:")
      ? { data: null }
      : await supabase.from("concept_requests").select("project_id, month, on_date, platforms, idea, reference_note").eq("id", first.request_id).maybeSingle();
    const projectId = (req?.project_id as string | undefined) ?? (first.project_id as string | null);
    if (!projectId) return NextResponse.json({ error: "These ideas' planner isn't available" }, { status: 404 });
    const day = (first.slot_date as string | null) ?? null;
    const setup = await conceptSetup(supabase, user.id, {
      projectId,
      month: req ? ((req.month as string | null) ?? null) : day ? `${day.slice(0, 8)}01` : `${new Date().toISOString().slice(0, 8)}01`,
      date: req ? ((req.on_date as string | null) ?? null) : null,
      platforms: req ? ((req.platforms as string[]) ?? []) : [(first.platform as string) ?? "instagram"],
      idea: req ? ((req.idea as string | null) ?? null) : null,
      // The note of what the request was given to build on (phase193).
      reference: req ? ((req.reference_note as string | null) ?? null) : null,
    });
    if ("error" in setup) return NextResponse.json({ error: setup.error }, { status: setup.status });
    const out = await writeSlots(supabase, user.id, setup.client.agency_id, setup.ctx, setup.proof, group.map((r) => slotOf(r, setup.ctx)));
    if ("error" in out) return NextResponse.json({ error: out.error }, { status: out.status });
    group.forEach((r, i) => results.set(r.id as string, out.written[i].fields as Record<string, unknown>));
  }

  // Each idea becomes its written concept, as the caller.
  let written = 0;
  for (const r of ready) {
    const { claims, critic, ...fields } = results.get(r.id as string)!;
    const { data } = await supabase
      .from("concepts")
      .update({ ...fields, critic, chain: { ...((r.chain as object) ?? {}), claims }, state: "written", updated_at: new Date().toISOString() })
      .eq("id", r.id)
      .in("state", ["ok", "idea"])
      .select("id");
    written += data?.length ?? 0;
  }
  if (written < ready.length) return NextResponse.json({ error: `${written} of ${ready.length} written up; the rest couldn't be saved` }, { status: 500 });
  return NextResponse.json({ written });
}
