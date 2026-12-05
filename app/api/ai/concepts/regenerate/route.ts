import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runAiTask } from "@/lib/ai/run-ai-task";
import { conceptSetup } from "@/lib/concepts-server";
import { criticPrompt, parseCritic, parseWritten, untraceable, writePrompt, type PlanSlot } from "@/lib/concepts";

export const maxDuration = 120;

// Regenerate (phase178, the brief): a replacement concept for one slot,
// written with the account manager's rating, reason tags and note (and any
// words sent with it), then scored by the critic. Two calls, both counted.
// The old concept is kept, linked from the new one, and no longer shown.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { conceptId?: string; feedback?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  if (!body.conceptId) return NextResponse.json({ error: "Pick a concept" }, { status: 400 });

  const { data: old } = await supabase
    .from("concepts")
    .select("id, request_id, client_id, position, slot_date, slot_time, platform, format, title, visual_concept, text_on_image, copy_options, chain, rating, tags, note, replaced_at, creative_id, state, project_id, saved_by, saved_at")
    .eq("id", body.conceptId)
    .maybeSingle();
  if (!old) return NextResponse.json({ error: "This concept isn't available" }, { status: 404 });
  if (old.replaced_at) return NextResponse.json({ error: "This concept has already been replaced" }, { status: 409 });
  if (old.creative_id) return NextResponse.json({ error: "This concept is already in the planner" }, { status: 409 });
  // An idea is OK'd and written up, or dismissed (phase179), not regenerated.
  if (old.state !== "written") return NextResponse.json({ error: "Write this idea up first" }, { status: 409 });
  const { data: req } = old.request_id
    ? await supabase.from("concept_requests").select("project_id, month, on_date, platforms, idea, reference_note").eq("id", old.request_id).maybeSingle()
    : { data: null };
  // A saved idea whose set was deleted (phase182) is read from itself.
  const projectId = (req?.project_id as string | undefined) ?? (old.project_id as string | null);
  if (!projectId) return NextResponse.json({ error: "This idea's planner isn't available" }, { status: 404 });
  const day = (old.slot_date as string | null) ?? null;
  const setup = await conceptSetup(supabase, user.id, {
    projectId,
    month: req ? ((req.month as string | null) ?? null) : day ? `${day.slice(0, 8)}01` : `${new Date().toISOString().slice(0, 8)}01`,
    date: req ? ((req.on_date as string | null) ?? null) : null,
    platforms: req ? ((req.platforms as string[]) ?? []) : [(old.platform as string) ?? "instagram"],
    idea: req ? ((req.idea as string | null) ?? null) : null,
    // The note of what the request was given to build on (phase193).
    reference: req ? ((req.reference_note as string | null) ?? null) : null,
  });
  if ("error" in setup) return NextResponse.json({ error: setup.error }, { status: setup.status });
  const { ctx, client, proof, proofIds } = setup;

  const chain = (old.chain ?? {}) as Record<string, unknown>;
  const slot: PlanSlot = {
    date: (old.slot_date as string) ?? ctx.days[0],
    time: (old.slot_time as string) ?? "10:00",
    platform: (old.platform as string) ?? ctx.platforms[0]?.key ?? "instagram",
    format: (old.format as string) ?? ctx.platforms[0]?.formats[0]?.id ?? "ig_feed",
    feature: String(chain.feature ?? ""),
    wiifm: String(chain.wiifm ?? ""),
    bucket: String(chain.bucket ?? ""),
    levers: Array.isArray(chain.levers) ? (chain.levers as string[]) : [],
    funnel: String(chain.funnel ?? "awareness"),
    dateHook: (chain.dateHook as string | null) ?? null,
    angle: String(chain.angle ?? ""),
  };
  const feedback = [
    old.rating === -1 ? "Thumbs down." : old.rating === 1 ? "Thumbs up, but wants another take." : null,
    (old.tags as string[] | null)?.length ? `Reasons: ${(old.tags as string[]).join(", ")}.` : null,
    old.note ? `Note: ${old.note}` : null,
    body.feedback?.trim() ? `Also: ${body.feedback.trim().slice(0, 1000)}` : null,
  ]
    .filter(Boolean)
    .join(" ") || "Wants a different take on this slot.";
  const previous = `${old.title}. ${old.visual_concept ?? ""} Captions: ${((old.copy_options as string[]) ?? []).join(" | ")}`;

  const w = await runAiTask(supabase, client.agency_id, user.id, "concept_write", writePrompt(ctx, [slot], { previous, feedback }));
  if (!w.ok) return NextResponse.json({ error: w.error }, { status: w.status });
  const concept = parseWritten(w.text ?? "", 1)?.[0];
  if (!concept) return NextResponse.json({ error: "Frank's concept didn't come back in a form it could use. Try again." }, { status: 502 });
  const c = await runAiTask(supabase, client.agency_id, user.id, "concept_critic", criticPrompt(ctx, [{ slot, concept }]));
  const critic = c.ok ? parseCritic(c.text ?? "", 1)?.[0] ?? null : null;
  const invented = untraceable(concept.claims, proofIds);

  const { data: added, error } = await supabase
    .from("concepts")
    .insert({
      request_id: old.request_id,
      client_id: old.client_id,
      position: old.position,
      slot_date: slot.date,
      slot_time: slot.time,
      platform: slot.platform,
      format: slot.format,
      title: concept.title,
      visual_concept: concept.visualConcept,
      text_on_image: concept.textOnImage,
      copy_options: concept.copy,
      approach_notes: concept.approachNotes,
      chain: { ...chain, claims: concept.claims.map((cl) => ({ claim: cl.claim, source: cl.source, proof: proof.find((p) => p.id === cl.source.trim().toUpperCase()) ?? null })) },
      critic: critic
        ? { ...critic, flags: [...critic.flags, ...invented.map((x) => `Not in the Proof Bank: ${x}`)], verdict: invented.length ? "rework" : critic.verdict }
        : { score: null, verdict: invented.length ? "rework" : null, reasoning: "The critic didn't answer this time.", notes: {}, flags: invented.map((x) => `Not in the Proof Bank: ${x}`) },
      regenerated_from: old.id,
      project_id: projectId,
      // Still in the folder it was saved to.
      saved_by: old.saved_by,
      saved_at: old.saved_at,
    })
    .select("id")
    .single();
  if (error || !added) return NextResponse.json({ error: "Couldn't save the new concept" }, { status: 500 });
  const { data: hid } = await supabase.from("concepts").update({ replaced_at: new Date().toISOString() }).eq("id", old.id).select("id");
  if (!hid?.length) return NextResponse.json({ error: "The new concept was saved, but the old one couldn't be put away" }, { status: 500 });
  return NextResponse.json({ id: added.id });
}
