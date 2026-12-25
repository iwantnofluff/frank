import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchProfile, isTokenGone, type InstagramProfile } from "./api";
import { usableToken } from "./store";

// Server-only. Each connected account's followers, following and posts, one
// row a day (phase237), so a client's growth can be shown: Instagram only
// ever gives today's. A day that couldn't be read is left out, never
// guessed.

const today = () => new Date().toISOString().slice(0, 10);

// Today's reading; read again the same day, the later one stands.
export async function saveDailyCounts(
  admin: SupabaseClient,
  connection: { id: string; clientId: string },
  profile: Pick<InstagramProfile, "followers_count" | "follows_count" | "media_count">,
): Promise<boolean> {
  // Nothing worth a row without the followers.
  if (profile.followers_count === undefined || profile.followers_count === null) return false;
  const { error } = await admin.from("instagram_daily_counts").upsert(
    {
      connection_id: connection.id,
      client_id: connection.clientId,
      on_date: today(),
      followers_count: profile.followers_count,
      follows_count: profile.follows_count ?? null,
      media_count: profile.media_count ?? null,
      read_at: new Date().toISOString(),
    },
    { onConflict: "connection_id,on_date" },
  );
  if (error) throw new Error(error.message);
  return true;
}

export interface DailyCountsRun {
  accounts: number;
  saved: number;
  failed: number;
}

// A few accounts at once: quick, without a burst at Instagram.
const AT_ONCE = 5;

// The nightly run's: every working account, or one agency's (the tests').
export async function logDailyCounts(admin: SupabaseClient, agencyId?: string): Promise<DailyCountsRun> {
  const run: DailyCountsRun = { accounts: 0, saved: 0, failed: 0 };
  let q = admin.from("instagram_connections").select("id, client_id").is("needs_reconnect_at", null);
  if (agencyId) q = q.eq("agency_id", agencyId);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const conns = data ?? [];
  const one = async (conn: (typeof conns)[number]) => {
    run.accounts++;
    try {
      const token = await usableToken(admin, conn.id as string);
      if (!token) throw new Error("No token");
      const profile = await fetchProfile(token);
      if (!(await saveDailyCounts(admin, { id: conn.id as string, clientId: conn.client_id as string }, profile))) {
        throw new Error("Instagram gave no follower count");
      }
      run.saved++;
    } catch (e) {
      run.failed++;
      if (isTokenGone(e)) {
        await admin.from("instagram_connections").update({ needs_reconnect_at: new Date().toISOString() }).eq("id", conn.id);
      }
      console.error("Daily counts: an Instagram account failed", conn.id, (e as Error).message);
    }
  };
  for (let i = 0; i < conns.length; i += AT_ONCE) await Promise.all(conns.slice(i, i + AT_ONCE).map(one));
  return run;
}
