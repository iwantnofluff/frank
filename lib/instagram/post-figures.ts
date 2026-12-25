import type { SupabaseClient } from "@supabase/supabase-js";
import { isTokenGone } from "./api";
import { recentMedia } from "./live-dates";
import { usableToken } from "./store";
import { cleanFigures } from "@/lib/post-results";

// Server-only. How each post found live on Instagram is doing (phase239):
// its likes and comments, read each night for as long as they still move
// much, onto its live date. A post Instagram gives no figure for (its likes
// hidden) keeps what it had.

const DAY = 86_400_000;
const LOOK_BACK_DAYS = 120;
const AT_ONCE = 5;

export interface PostFiguresRun {
  accounts: number;
  posts: number;
  failed: number;
}

// Every agency's, or one's (the tests').
export async function logPostFigures(admin: SupabaseClient, agencyId?: string): Promise<PostFiguresRun> {
  const run: PostFiguresRun = { accounts: 0, posts: 0, failed: 0 };
  let q = admin.from("instagram_connections").select("id, client_id").is("needs_reconnect_at", null);
  if (agencyId) q = q.eq("agency_id", agencyId);
  const { data: conns, error } = await q;
  if (error) throw new Error(error.message);
  const since = Date.now() - LOOK_BACK_DAYS * DAY;

  const one = async (conn: { id: string; client_id: string }) => {
    run.accounts++;
    try {
      // This client's posts found on Instagram, whichever project they're in.
      const { data: rows, error: rowsError } = await admin
        .from("post_live_dates")
        .select("creative_id, instagram_media_id, figures, creatives!inner(projects!inner(client_id))")
        .eq("creatives.projects.client_id", conn.client_id)
        .not("instagram_media_id", "is", null)
        .gte("live_at", new Date(since).toISOString());
      if (rowsError) throw new Error(rowsError.message);
      if (!rows?.length) return;
      const token = await usableToken(admin, conn.id);
      if (!token) return;
      const media = new Map((await recentMedia(token, since)).map((m) => [m.id, m]));
      const at = new Date().toISOString();
      const updates = rows.flatMap((r) => {
        const m = media.get(r.instagram_media_id as string);
        const read = m ? cleanFigures({ likes: m.like_count, comments: m.comments_count }) : {};
        return Object.keys(read).length ? [{ id: r.creative_id as string, figures: { ...cleanFigures(r.figures), ...read } }] : [];
      });
      for (let i = 0; i < updates.length; i += 20) {
        const done = await Promise.all(
          updates.slice(i, i + 20).map((u) => admin.from("post_live_dates").update({ figures: u.figures, figures_at: at }).eq("creative_id", u.id)),
        );
        const bad = done.find((d) => d.error);
        if (bad?.error) throw new Error(bad.error.message);
      }
      run.posts += updates.length;
    } catch (e) {
      run.failed++;
      if (isTokenGone(e)) {
        await admin.from("instagram_connections").update({ needs_reconnect_at: new Date().toISOString() }).eq("id", conn.id);
      }
      console.error("Post figures: an Instagram account failed", conn.id, (e as Error).message);
    }
  };
  const list = (conns ?? []) as { id: string; client_id: string }[];
  for (let i = 0; i < list.length; i += AT_ONCE) await Promise.all(list.slice(i, i + AT_ONCE).map(one));
  return run;
}
