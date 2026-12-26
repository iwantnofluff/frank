import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { fetchOneMedia, InstagramError, isTokenGone, type InstagramMedia } from "@/lib/instagram/api";
import { usableToken } from "@/lib/instagram/store";
import { cleanFigures } from "@/lib/post-results";

// Which Instagram post one of Frank's is, picked by the team where Frank
// couldn't tell (decided directly, 26 Dec 2026): it finds them by caption
// alone, and strictly, so one edited while posting is missed. Kept just as
// one Frank found, so its figures, its Feed tile and Meta's deletion
// requests all treat it the same. `mediaId` null: it isn't on Instagram.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { creativeId?: unknown; mediaId?: unknown } | null;
  const creativeId = body?.creativeId;
  const mediaId = body?.mediaId;
  if (typeof creativeId !== "string" || !/^[0-9a-f-]{36}$/.test(creativeId) || !(mediaId === null || (typeof mediaId === "string" && /^[\w-]{1,64}$/.test(mediaId)))) {
    return NextResponse.json({ error: "Pick one of the account's posts" }, { status: 400 });
  }

  // Theirs to see (RLS), and on the agency's side.
  const supabase = await createClient();
  const { data: post } = await supabase.from("creatives").select("id, agency_id, scheduled_at, project:projects(client_id)").eq("id", creativeId).maybeSingle();
  if (!post) return NextResponse.json({ error: "This post can't be found" }, { status: 404 });
  const { data: staff } = await supabase.rpc("is_agency_staff", { check_agency_id: post.agency_id });
  if (staff !== true) return NextResponse.json({ error: "Only your team can match posts" }, { status: 403 });

  const admin = createServiceRoleClient();
  if (mediaId === null) {
    // Live by hand again, on the day it was planned for.
    const { data: undone, error } = await admin
      .from("post_live_dates")
      .update({
        source: "manual",
        instagram_media_id: null,
        permalink: null,
        figures: null,
        figures_at: null,
        ...(post.scheduled_at && { live_at: post.scheduled_at }),
      })
      .eq("creative_id", creativeId)
      .eq("source", "instagram")
      .select("creative_id");
    if (error) return failed(error);
    if (!undone.length) return NextResponse.json({ error: "This post isn't matched to one on Instagram" }, { status: 409 });
    return NextResponse.json({ ok: true });
  }

  const clientId = (post.project as unknown as { client_id: string } | null)?.client_id;
  const { data: conn } = await admin.from("instagram_connections").select("id, needs_reconnect_at").eq("client_id", clientId ?? "").maybeSingle();
  if (!conn || conn.needs_reconnect_at) return NextResponse.json({ error: "Their Instagram needs connecting again first" }, { status: 409 });

  // Asked of Instagram, not taken from the browser: its time, link and
  // figures, and that it's this account's at all.
  let media: InstagramMedia;
  try {
    const token = await usableToken(admin, conn.id as string);
    if (!token) return NextResponse.json({ error: "Their Instagram needs connecting again first" }, { status: 409 });
    media = await fetchOneMedia(token, mediaId);
  } catch (e) {
    if (isTokenGone(e)) await admin.from("instagram_connections").update({ needs_reconnect_at: new Date().toISOString() }).eq("id", conn.id);
    console.error("Matching a post on Instagram failed", creativeId, (e as Error).message);
    return NextResponse.json({ error: e instanceof InstagramError ? "Instagram couldn't find that post on this account" : "Instagram didn't answer. Please try again." }, { status: 502 });
  }

  const figures = cleanFigures({ likes: media.like_count, comments: media.comments_count });
  const read = Object.keys(figures).length > 0;
  const { error } = await admin.from("post_live_dates").upsert(
    {
      creative_id: creativeId,
      agency_id: post.agency_id,
      instagram_media_id: media.id,
      permalink: media.permalink,
      live_at: media.timestamp,
      scheduled_at: post.scheduled_at,
      source: "instagram",
      matched_at: new Date().toISOString(),
      figures: read ? figures : null,
      figures_at: read ? new Date().toISOString() : null,
    },
    { onConflict: "creative_id" },
  );
  if (error?.code === "23505") return NextResponse.json({ error: "That Instagram post is already matched to another post in Frank" }, { status: 409 });
  if (error) return failed(error);
  const { error: moveError } = await admin.rpc("mark_posts_live", { p_creative_ids: [creativeId] });
  if (moveError) return failed(moveError);
  return NextResponse.json({ ok: true });
}

function failed(error: { message: string }) {
  console.error("Matching a post on Instagram couldn't be saved", error.message);
  return NextResponse.json({ error: "That couldn't be saved. Please try again." }, { status: 500 });
}
