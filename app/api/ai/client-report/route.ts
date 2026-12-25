import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { runAiTask } from "@/lib/ai/run-ai-task";
import type { AllowanceStatus } from "@/lib/ai/credits";
import type { Attachment } from "@/lib/ai/attachment";
import { loadArtworkImage } from "@/lib/ai/artwork-image";
import { modelById } from "@/lib/ai/models";
import { insightsPrompt, postAnalysesPrompt, recommendationsPrompt, splitAnalyses, splitParts, tidyPoints, type PromptPost } from "@/lib/ai/build-report-prompts";
import {
  analysedPosts,
  bestPosts,
  growthIn,
  isMonthId,
  monthLabel,
  NOTHING_WRITTEN,
  outPosts,
  POSTS_A_REQUEST,
  REPORT_POST_SELECT,
  reportFacts,
  reportOf,
  toReportPost,
  toWrite,
  workFor,
  type DailyCount,
  type Item,
  type Period,
  type RPost,
  type RProject,
  type Snapshot,
  type Story,
  type Written,
} from "@/lib/client-report";
import { baselineFor, byFormatFacts, FIGURES, figuresOf, type DatedPost } from "@/lib/post-results";
import { formatById } from "@/lib/formats";
import { addMonths, planOf, reportStrategy, STRATEGY_SELECT, type StrategyRow } from "@/lib/monthly-strategy";
import { isPendingNote, SECTION_LABELS_FOR_AI } from "@/lib/knowledge-sections";

// Generate Report (phase243, decided directly): a client's month, once it's
// over, written by Frank in one go: what stood out, what to do next, and
// each post's analysis. The team's only, on asking, and once a month for
// each project (or all of them). Its figures are kept as they are now, and
// everything Frank writes is written from those, so what couldn't be
// written the first time can be finished later (reportId). Read here as the
// caller, never taken from the page.
export const maxDuration = 300;
const PAGE = 1000;
const HOUR = 3_600_000;
const fail = (error: string, status: number, more: Record<string, unknown> = {}) => NextResponse.json({ error, ...more }, { status });
const formatName = (f: string | null) => (f && formatById(f)?.label) || "Post";
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Not signed in", 401);
  let body: { clientId?: string; projectId?: string | null; month?: string; since?: string; until?: string; prevSince?: string; tzOffset?: number; reportId?: string };
  try {
    body = await request.json();
  } catch {
    return fail("Invalid request body", 400);
  }
  if (!body.clientId) return fail("clientId is required", 400);
  const clientId = body.clientId;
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

  let kept: { id: string; have: Written } | null = null;
  let snapshot: Snapshot;
  let scope: string;
  let month: string;
  let project: RProject | null = null;
  let projectIds: string[] = [];
  if (body.reportId) {
    const { data: row } = await supabase
      .from("client_reports")
      .select("id, scope, period, snapshot, insights, recommendations, analyses, story")
      .eq("id", body.reportId)
      .eq("client_id", clientId)
      .maybeSingle();
    if (!row || !isMonthId(row.period)) return fail("This report isn't available", 404);
    kept = { id: row.id, have: { insights: row.insights, recommendations: row.recommendations, analyses: row.analyses as Record<string, string>, story: row.story as Story } };
    snapshot = row.snapshot as Snapshot;
    scope = row.scope;
    month = row.period;
  } else {
    const now = new Date();
    const [since, until, prevSince] = [body.since, body.until, body.prevSince].map((d) => new Date(d ?? ""));
    if (!isMonthId(body.month) || !isLastMonth(body.month, [prevSince, since, until], now)) return fail("A report is for the month that's just ended.", 400);
    month = body.month;
    const work = await clientWork(supabase, clientId);
    if (!work) return fail("Couldn't load the posts", 500);
    project = body.projectId ? (work.projects.find((p) => p.id === body.projectId) ?? null) : null;
    if (body.projectId && !project) return fail("This project isn't available", 404);
    scope = project?.id ?? "all";
    projectIds = project ? [project.id] : work.projects.map((p) => p.id);
    const made = await already(supabase, clientId, scope, month);
    if (made) return NextResponse.json({ id: made });

    const tzOffset = typeof body.tzOffset === "number" && Math.abs(body.tzOffset) <= 14 * 60 ? body.tzOffset : now.getTimezoneOffset();
    const period: Period = { since, until, prevSince, prevLabel: "", month: true };
    const [{ data: counts, error: countsError }, { data: prefs, error: prefsError }, { data: account }] = await Promise.all([
      // The newest thousand: over two years.
      supabase.from("instagram_daily_counts").select("on_date, followers_count").eq("client_id", clientId).not("followers_count", "is", null).order("on_date", { ascending: false }).limit(1000),
      supabase.from("client_preferences").select("contracted_posts_per_month").eq("client_id", clientId).maybeSingle(),
      supabase.from("instagram_connections").select("username").eq("client_id", clientId).maybeSingle(),
    ]);
    if (countsError || prefsError) return fail("Couldn't load the figures", 500);
    const followers: DailyCount[] = (counts ?? []).map((c) => ({ on: c.on_date as string, followers: c.followers_count as number })).reverse();
    snapshot = {
      now: now.toISOString(),
      since: since.toISOString(),
      until: until.toISOString(),
      prevSince: prevSince.toISOString(),
      ...workFor(work.projects, work.posts, project?.id ?? "", period, now),
      followers: growthIn(followers, inTheirDays(period, tzOffset))?.readings ?? [],
      username: (account?.username as string | undefined) ?? null,
      contract: (prefs?.contracted_posts_per_month as number | null | undefined) ?? null,
      captions: {},
      textOnImage: {},
      tzOffset,
    };
    const ids = analysedPosts(reportOf(snapshot, scope).report).map((i) => i.post.id);
    const words = await wordsOf(supabase, ids);
    if (!words) return fail("Couldn't load the posts' copy", 500);
    Object.assign(snapshot, words);
  }

  const have = kept?.have ?? NOTHING_WRITTEN;
  const todo = toWrite(reportOf(snapshot, scope).report, have);
  if (!todo.requests) {
    return kept ? NextResponse.json({ id: kept.id }) : fail(`Nothing was delivered in ${monthLabel(month)}, so there's no report to generate.`, 400);
  }
  // Not started unless all of it can be: half a report isn't what was asked
  // for. runAiTask still has the last word on each request.
  const { data: allowance, error: allowanceError } = await supabase.rpc("ai_allowance_status", { p_agency: agencyId });
  const status = (allowance as AllowanceStatus[] | null)?.[0];
  if (allowanceError || !status) return fail("Couldn't check this workspace's usage", 500);
  const left = Math.max(0, status.allowance - status.used) + status.credits;
  if (left < todo.requests) {
    return fail(
      `This report needs ${todo.requests} AI requests and this workspace has ${left} left this month. Owners and Admins can top up in Settings → AI Governance → Credit Usage, or it resets on the 1st.`,
      429,
    );
  }

  const strategy = await strategyOf(supabase, clientId, month, reportOf(snapshot, scope).report.deliveredPosts > 0);
  if (!strategy) return fail("Couldn't load the month's strategy", 500);
  const { written, error } = await write({ supabase, agencyId, userId: user.id, clientId, clientName: client.name as string, snapshot, scope, todo, plan: strategy.forFrank });
  // The strategy as it is now, unless it's been kept already.
  const plans = { plan: have.story.plan ?? strategy.plan, next: have.story.next ?? strategy.next };
  // Nothing came: nothing to keep. Anything that did is kept, as it's been
  // paid for, and the rest can be finished.
  if (![written.insights, written.recommendations, ...Object.values(written.analyses), written.story.summary, written.story.worked].some(Boolean)) return fail(error ?? "Frank's answer came back empty. Try again.", 502);
  if (kept) {
    const { data, error: saveError } = await supabase
      .from("client_reports")
      .update({
        insights: have.insights.trim() ? have.insights : written.insights,
        recommendations: have.recommendations.trim() ? have.recommendations : written.recommendations,
        analyses: { ...written.analyses, ...have.analyses },
        story: {
          ...plans,
          summary: have.story.summary?.trim() ? have.story.summary : written.story.summary,
          delivered: have.story.delivered?.trim() ? have.story.delivered : written.story.delivered,
          worked: have.story.worked?.trim() ? have.story.worked : written.story.worked,
        },
      })
      .eq("id", kept.id)
      .select("id");
    if (saveError || !data?.length) return fail("Frank wrote it, but it couldn't be saved. Try again.", 500);
    return NextResponse.json({ id: kept.id });
  }
  const { data: row, error: keepError } = await supabase
    .from("client_reports")
    .insert({
      client_id: clientId,
      scope,
      project_ids: projectIds,
      project_name: (project?.name ?? "All projects").slice(0, 300),
      period: month,
      period_label: monthLabel(month),
      snapshot,
      ...written,
      story: { ...written.story, ...plans },
    })
    .select("id")
    .single();
  if (row) return NextResponse.json({ id: row.id });
  // Someone else generated it meanwhile: theirs.
  const theirs = keepError?.code === "23505" ? await already(supabase, clientId, scope, month) : null;
  if (theirs) return NextResponse.json({ id: theirs });
  console.error("client_reports insert failed", keepError);
  return fail("Frank wrote the report, but it couldn't be saved. Try again.", 500);
}

// The month just over, as the person asking has it: its first and last
// moments are theirs, so within a day's clocks of UTC's.
function isLastMonth(id: string, [prevSince, since, until]: Date[], now: Date): boolean {
  const [y, m] = id.slice(2).split("-").map(Number);
  const near = (d: Date, month: number) => Math.abs(d.getTime() - Date.UTC(y, month, 1)) <= 14 * HOUR;
  if (![near(prevSince, m - 2), near(since, m - 1), near(until, m)].every(Boolean)) return false;
  return until <= now && now.getTime() < Date.UTC(y, m + 1, 1) + 14 * HOUR;
}

async function already(supabase: SupabaseClient, clientId: string, scope: string, month: string): Promise<string | null> {
  const { data } = await supabase.from("client_reports").select("id").eq("client_id", clientId).eq("scope", scope).eq("period", month).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

// A moment as the server would write it were its clock the reader's.
const theirs = (d: Date, tzOffset: number) => new Date(d.getTime() + (d.getTimezoneOffset() - tzOffset) * 60_000);
// A period whose days are read off its dates (growthIn), in the reader's.
const inTheirDays = (p: Period, tzOffset: number): Period => ({
  ...p,
  since: theirs(p.since, tzOffset),
  until: new Date(theirs(new Date(p.until.getTime() - 1), tzOffset).getTime() + 1),
});

// Everything still to write, side by side, from the kept figures alone.
async function write(input: {
  supabase: SupabaseClient;
  agencyId: string;
  userId: string;
  clientId: string;
  clientName: string;
  snapshot: Snapshot;
  scope: string;
  todo: ReturnType<typeof toWrite>;
  plan: { label: string; value: string }[];
}): Promise<{ written: Written; error: string | null }> {
  const { supabase, agencyId, userId, clientId, clientName, snapshot, scope, todo, plan } = input;
  const { report, period, now } = reportOf(snapshot, scope);
  const local = (d: Date) => theirs(d, snapshot.tzOffset ?? d.getTimezoneOffset());
  const [knowledge, artwork] = await Promise.all([brandNotes(supabase, clientId), artworkOf(supabase, agencyId, todo.posts.map((i) => i.post.id))]);
  const dated: DatedPost[] = outPosts(snapshot.projects, snapshot.posts, now);
  const forPrompt = ({ post, at }: Item): PromptPost => {
    const own: DatedPost = { id: post.id, at: at!, format: post.format, figures: figuresOf(post) };
    const baselines: PromptPost["baselines"] = {};
    for (const f of FIGURES) {
      const b = own.figures[f.key] === undefined ? null : baselineFor(own, dated, f.key);
      if (b) baselines[f.key] = b;
    }
    return {
      name: post.name,
      date: day(local(at!)),
      format: formatName(post.format),
      caption: snapshot.captions[post.id] || null,
      textOnImage: snapshot.textOnImage?.[post.id] || null,
      figures: own.figures,
      baselines,
    };
  };
  const shown = analysedPosts(report);
  const ids = new Set(shown.map((i) => i.post.id));
  const growth = growthIn(snapshot.followers, inTheirDays(period, snapshot.tzOffset ?? now.getTimezoneOffset()));
  const about = {
    clientName,
    periodLabel: `${day(local(period.since))} to ${day(local(new Date(period.until.getTime() - 1)))}`,
    knowledge,
    posts: shown.map((i) => ({ ...forPrompt(i), textOnImage: null })),
  };
  let error: string | null = null;
  const ask = async (task: "report_insights" | "report_recommendations" | "post_analysis", prompt: string, images: Attachment[] = []) => {
    const r = await runAiTask(supabase, agencyId, userId, task, prompt, images);
    if (!r.ok) error ??= r.error ?? null;
    return r.ok ? (r.text ?? "") : "";
  };
  const batches: Item[][] = [];
  for (let i = 0; i < todo.posts.length; i += POSTS_A_REQUEST) batches.push(todo.posts.slice(i, i + POSTS_A_REQUEST));
  const [insights, recommendations, ...analyses] = await Promise.all([
    todo.insights
      ? ask(
          "report_insights",
          insightsPrompt({
            ...about,
            plan,
            facts: [
              // A contract covers all of the client's posts.
              ...reportFacts({
                report,
                period,
                growth,
                contract: scope === "all" ? snapshot.contract : null,
                now,
                day: (d) => local(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
              }),
              ...byFormatFacts(dated.filter((d) => ids.has(d.id)), formatName),
            ],
          }),
        )
      : "",
    todo.recommendations
      ? ask(
          "report_recommendations",
          recommendationsPrompt({ ...about, best: bestPosts(shown).map((i) => i.post.name), followers: growth ? `${growth.from.followers} on ${growth.from.on}, ${growth.to.followers} on ${growth.to.on}.` : null }),
        )
      : "",
    ...batches.map(async (batch) => {
      const images = batch.flatMap((i, n): Attachment[] => {
        const image = artwork.get(i.post.id);
        return image ? [{ ...image, title: `Post ${n + 1}` }] : [];
      });
      const text = await ask("post_analysis", postAnalysesPrompt({ clientName, knowledge, posts: batch.map((i) => ({ ...forPrompt(i), hasImage: artwork.has(i.post.id) })) }), images);
      return splitAnalyses(text, batch.length).flatMap((t, n) => (t ? [[batch[n].post.id, t] as const] : []));
    }),
  ]);
  const start = splitParts(insights, ["Summary", "Insights", "Strategy"], "Insights");
  const after = splitParts(recommendations, ["Recommendations", "What worked"], "Recommendations");
  return {
    written: {
      insights: tidyPoints(start.Insights, 6000),
      recommendations: tidyPoints(after.Recommendations, 6000),
      analyses: Object.fromEntries(analyses.flat()),
      story: { summary: tidyPoints(start.Summary, 4000), delivered: tidyPoints(start.Strategy, 4000), worked: tidyPoints(after["What worked"], 4000) },
    },
    error,
  };
}

// The month's strategy and the next month's, for a report with posts in it:
// as the client is shown it, and everything but the team's notes for Frank.
async function strategyOf(supabase: SupabaseClient, clientId: string, month: string, posts: boolean) {
  if (!posts) return { plan: [], next: [], forFrank: [] };
  const first = `${month.slice(2)}-01`;
  const after = addMonths(first, 1);
  const { data, error } = await supabase.from("client_monthly_strategies").select(`month, archived_at, ${STRATEGY_SELECT}`).eq("client_id", clientId).in("month", [first, after]);
  if (error) return null;
  const rows = data as unknown as (StrategyRow & { month: string; archived_at: string | null })[];
  const its = rows.find((r) => r.month === first);
  return {
    plan: planOf(its),
    next: planOf(rows.find((r) => r.month === after && !r.archived_at)),
    forFrank: reportStrategy(its),
  };
}

// Each post's caption as it is now, and the words on its artwork.
async function wordsOf(supabase: SupabaseClient, ids: string[]): Promise<Pick<Snapshot, "captions" | "textOnImage"> | null> {
  if (!ids.length) return { captions: {}, textOnImage: {} };
  const [{ data: versions, error }, { data: posts, error: postError }] = await Promise.all([
    supabase.from("copy_versions").select("creative_id, version_no, fields").in("creative_id", ids).order("version_no", { ascending: false }),
    supabase.from("creatives").select("id, slide_text").in("id", ids),
  ]);
  if (error || postError) return null;
  const captions: Record<string, string> = {};
  for (const v of versions ?? []) {
    const id = v.creative_id as string;
    if (id in captions) continue;
    const f = (v.fields ?? {}) as Record<string, string>;
    captions[id] = (f.caption ?? f.primary ?? "").slice(0, 1500);
  }
  const textOnImage: Record<string, string> = {};
  for (const p of posts ?? []) {
    const text = ((p.slide_text as string[] | null) ?? []).filter((t) => t?.trim()).join(" · ");
    if (text) textOnImage[p.id as string] = text.slice(0, 500);
  }
  return { captions, textOnImage };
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

// Each post's thumbnail, or its first image, for a model that reads them;
// none where there isn't one it can read.
async function artworkOf(supabase: SupabaseClient, agencyId: string, postIds: string[]): Promise<Map<string, Omit<Attachment, "title">>> {
  const out = new Map<string, Omit<Attachment, "title">>();
  if (!postIds.length) return out;
  const { data: agency } = await supabase.from("agencies").select("ai_default_model").eq("id", agencyId).single();
  if (modelById(agency?.ai_default_model ?? "")?.provider !== "anthropic") return out;
  type File = { storage_key: string; mime_type: string } | null;
  const [{ data: thumbs }, { data: versions }] = await Promise.all([
    supabase.from("thumbnail_versions").select("creative_id, asset:assets(storage_key, mime_type)").in("creative_id", postIds).order("version_no", { ascending: false }),
    supabase
      .from("creative_versions")
      .select("creative_id, asset:assets(storage_key, mime_type), slides:creative_version_slides(position, asset:assets(storage_key, mime_type))")
      .in("creative_id", postIds)
      .order("version_no", { ascending: false }),
  ]);
  const one = async (id: string) => {
    // The newest of each.
    const thumb = thumbs?.find((t) => t.creative_id === id);
    const version = versions?.find((v) => v.creative_id === id);
    const slides = ((version?.slides ?? []) as unknown as { position: number; asset: File }[]).sort((a, b) => a.position - b.position);
    const file = [thumb?.asset as unknown as File, slides[0]?.asset, version?.asset as unknown as File].find((f) => f?.mime_type.startsWith("image/"));
    const image = file && (await loadArtworkImage(supabase, file.storage_key, true));
    if (image) out.set(id, { base64: Buffer.from(image.bytes).toString("base64"), mediaType: image.mediaType });
  };
  for (let i = 0; i < postIds.length; i += POSTS_A_REQUEST) await Promise.all(postIds.slice(i, i + POSTS_A_REQUEST).map(one));
  return out;
}
