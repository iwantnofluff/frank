import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { runAiTask } from "@/lib/ai/run-ai-task";
import type { Attachment } from "@/lib/ai/attachment";
import { loadArtworkImage } from "@/lib/ai/artwork-image";
import { modelById } from "@/lib/ai/models";
import { insightsPrompt, postAnalysisPrompt, recommendationsPrompt, tidyPoints, type PromptPost } from "@/lib/ai/build-report-prompts";
import {
  buildReport,
  deliveredAt,
  growthIn,
  isPeriodId,
  REPORT_POST_SELECT,
  reportFacts,
  requestsFor,
  toReportPost,
  type DailyCount,
  type Period,
  type RPost,
  type RProject,
  type Snapshot,
  workFor,
} from "@/lib/client-report";
import { baselineFor, byFormatFacts, FIGURES, figuresOf, type DatedPost } from "@/lib/post-results";
import { formatById } from "@/lib/formats";
import { isPendingNote, SECTION_LABELS_FOR_AI } from "@/lib/knowledge-sections";

// Frank's words for a client's Report: one post's analysis (phase239), which
// the team keeps once they've edited it; or the whole Report over a period
// (phase241), what stood out and what to do next, kept here with the
// figures as they are now. The team's only, and only ever on asking: one
// request for each, through runAiTask. Everything is read here as the
// caller, never taken from the page.
export const maxDuration = 120;
const MAX_POSTS = 60;
const PAGE = 1000;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const formatName = (f: string | null) => (f && formatById(f)?.label) || "Post";
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Not signed in", 401);
  let body: { kind?: string; postId?: string; clientId?: string; projectId?: string | null; since?: string; until?: string; prevSince?: string; period?: string; tzOffset?: number };
  try {
    body = await request.json();
  } catch {
    return fail("Invalid request body", 400);
  }

  let clientId = body.clientId;
  if (body.kind === "post") {
    if (!body.postId) return fail("postId is required", 400);
    const { data } = await supabase.from("creatives").select("id, projects!inner(client_id)").eq("id", body.postId).maybeSingle();
    if (!data) return fail("This post isn't available", 404);
    clientId = (data.projects as unknown as { client_id: string }).client_id;
  } else if (body.kind !== "generate") return fail("Unknown request", 400);
  if (!clientId) return fail("clientId is required", 400);

  const { data: client } = await supabase.from("clients").select("id, name, agency_id").eq("id", clientId).maybeSingle();
  if (!client) return fail("This client isn't available", 404);
  const agencyId = client.agency_id as string;
  const { data: membership } = await supabase
    .from("memberships")
    .select("client_id")
    .eq("agency_id", agencyId)
    .eq("user_id", user.id)
    .is("removed_at", null)
    .maybeSingle();
  if (!membership || membership.client_id !== null) return fail("Staff access required", 403);

  const now = new Date();
  // Days as the person asking has them, wherever the server is.
  const offset = typeof body.tzOffset === "number" && Math.abs(body.tzOffset) <= 14 * 60 ? body.tzOffset : now.getTimezoneOffset();
  const local = (d: Date) => new Date(d.getTime() + (d.getTimezoneOffset() - offset) * 60_000);
  const [work, knowledge] = await Promise.all([clientWork(supabase, clientId), brandNotes(supabase, clientId)]);
  if (!work) return fail("Couldn't load the posts", 500);
  // The planner posts that have gone out, as the Report counts them.
  const planners = new Set(work.projects.filter((p) => p.delivery === "scheduled").map((p) => p.id));
  const posts = work.posts.flatMap((post) => {
    const at = planners.has(post.projectId) ? deliveredAt(post, "scheduled", now) : null;
    return at ? [{ post, at }] : [];
  });
  const dated: DatedPost[] = posts.map(({ post, at }) => ({ id: post.id, at, format: post.format, figures: figuresOf(post) }));
  const words = async (ids: string[]) => {
    const { data } = await supabase.from("copy_versions").select("creative_id, version_no, fields").in("creative_id", ids).order("version_no", { ascending: false });
    const latest = new Map<string, string>();
    for (const v of data ?? []) {
      if (latest.has(v.creative_id as string)) continue;
      const f = (v.fields ?? {}) as Record<string, string>;
      latest.set(v.creative_id as string, f.caption ?? f.primary ?? "");
    }
    return latest;
  };
  const forPrompt = (p: { post: RPost; at: Date }, caption: string | null, textOnImage: string | null): PromptPost => {
    const own = dated.find((d) => d.id === p.post.id)!;
    const baselines: PromptPost["baselines"] = {};
    for (const f of FIGURES) {
      const b = own.figures[f.key] === undefined ? null : baselineFor(own, dated, f.key);
      if (b) baselines[f.key] = b;
    }
    return {
      name: p.post.name,
      date: day(local(p.at)),
      format: formatName(p.post.format),
      caption: caption || null,
      textOnImage,
      figures: own.figures,
      baselines,
    };
  };

  if (body.kind === "post") {
    const found = posts.find((p) => p.post.id === body.postId);
    if (!found) return fail("Frank writes this once the post is approved and its date has passed.", 400);
    const [captions, { data: extra }, image] = await Promise.all([
      words([found.post.id]),
      supabase.from("creatives").select("slide_text").eq("id", found.post.id).maybeSingle(),
      artworkOf(supabase, agencyId, found.post.id),
    ]);
    const slides = ((extra?.slide_text as string[] | null) ?? []).filter((t) => t?.trim()).join(" · ");
    const prompt = postAnalysisPrompt({
      clientName: client.name as string,
      knowledge,
      post: forPrompt(found, captions.get(found.post.id) ?? null, slides || null),
      hasImage: !!image,
    });
    const r = await runAiTask(supabase, agencyId, user.id, "post_analysis", prompt, image ? [image] : []);
    return answer(r, 4000);
  }

  const [since, until, prevSince] = [body.since, body.until, body.prevSince].map((d) => new Date(d ?? ""));
  if (!isPeriodId(body.period) || [since, until, prevSince].some((d) => Number.isNaN(d.getTime())) || since >= until) return fail("A period is required", 400);
  const project = body.projectId ? work.projects.find((p) => p.id === body.projectId) : null;
  if (body.projectId && !project) return fail("This project isn't available", 404);
  const period: Period = { since, until, prevSince, prevLabel: "", month: body.period.startsWith("m:") };
  const report = buildReport(project ? [project] : work.projects, work.posts, period, now);
  const requests = requestsFor(report);
  if (!requests) return fail("There's nothing delivered or waiting in this period to write about.", 400);
  const inPeriod = posts
    .filter((p) => p.at >= since && p.at < until && (!project || p.post.projectId === project.id))
    .sort((a, b) => b.at.getTime() - a.at.getTime());
  const [captions, { data: counts, error: countsError }, { data: prefs, error: prefsError }, { data: account }] = await Promise.all([
    words(inPeriod.map((p) => p.post.id)),
    // The newest thousand: over two years.
    supabase.from("instagram_daily_counts").select("on_date, followers_count").eq("client_id", clientId).not("followers_count", "is", null).order("on_date", { ascending: false }).limit(1000),
    supabase.from("client_preferences").select("contracted_posts_per_month").eq("client_id", clientId).maybeSingle(),
    supabase.from("instagram_connections").select("username").eq("client_id", clientId).maybeSingle(),
  ]);
  if (countsError || prefsError) return fail("Couldn't load the figures", 500);
  const followers: DailyCount[] = (counts ?? []).map((c) => ({ on: c.on_date as string, followers: c.followers_count as number })).reverse();
  // Its days are read off the dates, so they're given as the reader's.
  const growth = growthIn(followers, { ...period, since: local(since), until: new Date(local(new Date(until.getTime() - 1)).getTime() + 1) });
  const contract = (prefs?.contracted_posts_per_month as number | null | undefined) ?? null;
  const last = local(new Date(Math.min(until.getTime() - 1, now.getTime())));
  const first = local(since);
  const short = (d: Date, year: boolean) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });
  const periodLabel = period.month
    ? first.toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    : `${short(first, first.getFullYear() !== last.getFullYear())} to ${short(last, true)}`;

  const read = inPeriod.slice(0, MAX_POSTS);
  const promptPosts = read.map((p) => forPrompt(p, captions.get(p.post.id) ?? null, null));
  const about = { clientName: client.name as string, periodLabel: `${day(first)} to ${day(last)}`, knowledge, posts: promptPosts };
  const shown = new Set(read.map((p) => p.post.id));
  const ask = (task: "report_insights" | "report_recommendations", prompt: string) => runAiTask(supabase, agencyId, user.id, task, prompt);
  const [insights, recommendations] = await Promise.all([
    ask(
      "report_insights",
      insightsPrompt({
        ...about,
        facts: [
          // A contract covers all of the client's posts.
          ...reportFacts({ report, period, growth, contract: project ? null : contract, now, day: (d) => short(local(d), false) }),
          ...byFormatFacts(dated.filter((d) => shown.has(d.id)), formatName),
        ],
      }),
    ),
    requests === 2
      ? ask(
          "report_recommendations",
          recommendationsPrompt({ ...about, followers: growth ? `${growth.from.followers} on ${growth.from.on}, ${growth.to.followers} on ${growth.to.on}.` : null }),
        )
      : null,
  ]);
  const written = [insights, recommendations].map((r) => (r?.ok ? tidyPoints(r.text ?? "", 6000) : ""));
  // Neither came: nothing to keep. One of them is kept without the other,
  // as it's been paid for.
  if (!written.some(Boolean)) return fail(insights.error ?? recommendations?.error ?? "Frank's answer came back empty. Try again.", insights.ok ? 502 : insights.status);

  const snapshot: Snapshot = {
    now: now.toISOString(),
    since: since.toISOString(),
    until: until.toISOString(),
    prevSince: prevSince.toISOString(),
    ...workFor(work.projects, work.posts, project?.id ?? "", period, now),
    followers: growth?.readings ?? [],
    username: (account?.username as string | undefined) ?? null,
    contract,
    captions: Object.fromEntries([...captions].map(([id, c]) => [id, c.slice(0, 600)])),
  };
  const { data: kept, error: keepError } = await supabase
    .from("client_reports")
    .insert({
      client_id: clientId,
      scope: project?.id ?? "all",
      project_ids: project ? [project.id] : work.projects.map((p) => p.id),
      project_name: (project?.name ?? "All projects").slice(0, 300),
      period: body.period,
      period_label: periodLabel,
      snapshot,
      insights: written[0],
      recommendations: written[1],
    })
    .select("id")
    .single();
  if (keepError || !kept) {
    console.error("client_reports insert failed", keepError);
    return fail("Frank wrote the report, but it couldn't be saved. Try again.", 500);
  }
  return NextResponse.json({ id: kept.id });
}

function answer(r: { ok: boolean; status: number; text?: string; error?: string }, max: number) {
  if (!r.ok) return fail(r.error ?? "Frank couldn't write that", r.status);
  const text = tidyPoints(r.text ?? "", max);
  return text ? NextResponse.json({ text }) : fail("Frank's answer came back empty. Try again.", 502);
}

// The client's projects and everything in them, as the Report reads them.
async function clientWork(supabase: SupabaseClient, clientId: string): Promise<{ projects: RProject[]; posts: RPost[] } | null> {
  const { data: rows, error } = await supabase.from("projects").select("id, name, type, delivery, archived_at").eq("client_id", clientId);
  if (error) return null;
  const projects: RProject[] = (rows ?? []).map((p) => ({ id: p.id, name: p.name, type: p.type, delivery: p.delivery, archived: !!p.archived_at }));
  const posts: RPost[] = [];
  if (!projects.length) return { projects, posts };
  for (let from = 0; ; from += PAGE) {
    const { data, error: postError } = await supabase
      .from("creatives")
      .select(REPORT_POST_SELECT)
      .in("project_id", projects.map((p) => p.id))
      .is("archived_at", null)
      .order("id")
      .range(from, from + PAGE - 1);
    if (postError) return null;
    posts.push(...(data ?? []).map((row) => toReportPost(row as Record<string, unknown>)));
    if (!data || data.length < PAGE) return { projects, posts };
  }
}

// What's written about the brand, the notes still Pending left out, short
// enough to sit behind one post.
async function brandNotes(supabase: SupabaseClient, clientId: string): Promise<string | null> {
  const { data } = await supabase.from("knowledge_entries").select("section, kind, title, body").eq("client_id", clientId).eq("kind", "text").order("created_at");
  const labels: Record<string, string> = SECTION_LABELS_FOR_AI;
  const text = (data ?? [])
    .filter((k) => k.body?.trim() && !isPendingNote(k))
    .map((k) => `[${labels[k.section as string] ?? k.section}] ${k.title ? `${k.title}: ` : ""}${(k.body as string).trim().slice(0, 700)}`)
    .join("\n");
  return text ? text.slice(0, 9000) : null;
}

// The post's thumbnail, or its first image, for a model that reads them;
// null with none it can read.
async function artworkOf(supabase: SupabaseClient, agencyId: string, postId: string): Promise<Attachment | null> {
  const { data: agency } = await supabase.from("agencies").select("ai_default_model").eq("id", agencyId).single();
  if (modelById(agency?.ai_default_model ?? "")?.provider !== "anthropic") return null;
  type File = { storage_key: string; mime_type: string } | null;
  const [{ data: thumb }, { data: version }] = await Promise.all([
    supabase.from("thumbnail_versions").select("asset:assets(storage_key, mime_type)").eq("creative_id", postId).order("version_no", { ascending: false }).limit(1).maybeSingle(),
    supabase
      .from("creative_versions")
      .select("asset:assets(storage_key, mime_type), slides:creative_version_slides(position, asset:assets(storage_key, mime_type))")
      .eq("creative_id", postId)
      .order("version_no", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const slides = ((version?.slides ?? []) as unknown as { position: number; asset: File }[]).sort((a, b) => a.position - b.position);
  const file = [thumb?.asset as unknown as File, slides[0]?.asset, version?.asset as unknown as File].find((f) => f?.mime_type.startsWith("image/"));
  if (!file) return null;
  const image = await loadArtworkImage(supabase, file.storage_key);
  return image ? { base64: Buffer.from(image.bytes).toString("base64"), mediaType: image.mediaType, title: "Artwork" } : null;
}
