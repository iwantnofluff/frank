import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { isCopy, pathsToRemove } from "@/lib/artwork-preview";
import { logLiveDates } from "@/lib/instagram/live-dates";
import { logDailyCounts } from "@/lib/instagram/daily-counts";
import { logPostFigures } from "@/lib/instagram/post-figures";
import { deliverSlack } from "@/lib/slack/deliver";
import { ROOT_DOMAIN } from "@/lib/tenant";

// The daily artwork run (phase60), called by Vercel's cron (vercel.json)
// with CRON_SECRET as its bearer token. Removes the artwork of Approved
// posts live longer than their client keeps artwork (7 days unless its Preferences say otherwise, phase70), notifies Owners and Admins about
// undated ones, then deletes the freed files from storage; and removes read
// notifications older than their workspace keeps them (phase90). First it
// logs posts found live on Instagram (phase98).
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  // Never open: without a secret set, nothing can run it.
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }

  const admin = createServiceRoleClient();
  // First, posts found live on their client's Instagram (phase98), so the
  // artwork clock below starts from when they really went live. Its own
  // step: a failure is logged, not a failed artwork run.
  let live: Awaited<ReturnType<typeof logLiveDates>> | null = null;
  try {
    live = await logLiveDates(admin);
  } catch (e) {
    console.error("Live dates failed", e);
  }
  // Each connected Instagram account's followers today (phase237), for a
  // client's growth. Its own step too.
  let counts: Awaited<ReturnType<typeof logDailyCounts>> | null = null;
  try {
    counts = await logDailyCounts(admin);
  } catch (e) {
    console.error("Daily Instagram counts failed", e);
  }
  // And how its posts are doing (phase239), after their live dates.
  let figures: Awaited<ReturnType<typeof logPostFigures>> | null = null;
  try {
    figures = await logPostFigures(admin);
  } catch (e) {
    console.error("Post figures failed", e);
  }
  // Anything a Slack channel is still owed (phase154): a post whose page
  // closed before it sent, or Slack briefly away. Its own step too.
  try {
    await deliverSlack(admin, { originFor: (subdomain) => `https://${subdomain ? `${subdomain}.` : ""}${ROOT_DOMAIN}` });
  } catch (e) {
    console.error("Slack catch-up failed", e);
  }
  const { data: keys, error } = await admin.rpc("run_artwork_housekeeping");
  if (error) {
    console.error("Artwork housekeeping failed", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const paths = (keys ?? []) as string[];
  let filesRemoved = 0;
  for (let i = 0; i < paths.length; i += 100) {
    const { data, error: removeError } = await admin.storage.from("assets").remove(pathsToRemove(paths.slice(i, i + 100)));
    // The rows are gone already; a file left behind is the known
    // storage-sweep gap, so it's logged rather than failing the run.
    if (removeError) console.error("Artwork file removal failed", removeError);
    // Originals only: their copies (lib/artwork-preview.ts) go too.
    filesRemoved += (data ?? []).filter((f) => !isCopy(f.name)).length;
  }
  // Read notifications past the time their workspace keeps them (phase90).
  // Its own step: a failure here is logged, not a failed artwork run.
  const { data: notificationsRemoved, error: purgeError } = await admin.rpc("purge_read_notifications");
  if (purgeError) console.error("Notification purge failed", purgeError);
  // Sample clients past their 7 days are hidden, never deleted (phase146):
  // the tour still uses them. Its own step too.
  const { data: hidden, error: sampleError } = await admin
    .from("clients")
    .update({ archived_at: new Date().toISOString(), sample_expires_at: "infinity" })
    .eq("is_sample", true)
    .is("archived_at", null)
    .lt("sample_expires_at", new Date().toISOString())
    .select("id");
  if (sampleError) console.error("Hiding samples failed", sampleError);
  const samplesHidden = hidden?.length ?? 0;
  return NextResponse.json({ ok: true, files: paths.length, filesRemoved, notificationsRemoved: notificationsRemoved ?? 0, live, counts, figures, samplesHidden });
}
