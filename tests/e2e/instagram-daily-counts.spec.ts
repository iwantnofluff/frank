import { createClient } from "@supabase/supabase-js";
import { test, expect } from "./fixtures";
import { logDailyCounts } from "@/lib/instagram/daily-counts";
import { saveConnection } from "@/lib/instagram/store";
import { encryptToken } from "@/lib/instagram/secrets";

// Each connected Instagram account's followers, a row a day (phase237,
// decided directly, 25 Dec 2026), for a client's growth. Instagram is stood
// in for; the run is the real one, against the test agency only.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const DAY = 86_400_000;
const day = (ago: number) => new Date(Date.now() - ago * DAY).toISOString().slice(0, 10);

async function signIn(email: string, password: string) {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await c.auth.signInWithPassword({ email, password });
  expect(error).toBeNull();
  return c;
}

test("a connected account's followers are saved a row a day, the team's to read, and gone with the account", async ({ frank }) => {
  test.setTimeout(60_000);
  const { data: conn } = await admin
    .from("instagram_connections")
    .insert({ client_id: frank.clientId, ig_user_id: "17841400000000237", username: "e2e_growth", connected_by_name: "E2E Staff" })
    .select("id")
    .single();
  const expires = new Date(Date.now() + 50 * DAY);
  await admin.from("instagram_tokens").insert({ connection_id: conn!.id, token_encrypted: encryptToken("e2e-token"), expires_at: expires.toISOString() });
  const rows = async () =>
    (await admin.from("instagram_daily_counts").select("on_date, followers_count, media_count").eq("client_id", frank.clientId).order("on_date")).data;

  const realFetch = globalThis.fetch;
  let followers = 1000;
  let answer: "ok" | "down" | "gone" = "ok";
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!String(input).startsWith("https://graph.instagram.com/")) return realFetch(input, init);
    if (answer === "down") return new Response(JSON.stringify({ error: { message: "Try later", code: 2 } }), { status: 500 });
    if (answer === "gone") return new Response(JSON.stringify({ error: { message: "Session ended", code: 190 } }), { status: 400 });
    return new Response(
      JSON.stringify({ user_id: "17841400000000237", id: "scoped-237", username: "e2e_growth", followers_count: followers, follows_count: 10, media_count: 50 }),
    );
  }) as typeof fetch;
  try {
    expect(await logDailyCounts(admin, frank.agencyId)).toEqual({ accounts: 1, saved: 1, failed: 0 });
    // Again the same day: the later reading, not a second row.
    followers = 1012;
    await logDailyCounts(admin, frank.agencyId);
    expect(await rows()).toEqual([{ on_date: day(0), followers_count: 1012, media_count: 50 }]);
    // Yesterday's stays beside today's.
    await admin.from("instagram_daily_counts").insert({ connection_id: conn!.id, client_id: frank.clientId, on_date: day(1), followers_count: 990 });
    // Instagram away for a moment: said, nothing written over.
    answer = "down";
    expect(await logDailyCounts(admin, frank.agencyId)).toEqual({ accounts: 1, saved: 0, failed: 1 });
    expect((await rows())!.map((r) => r.followers_count)).toEqual([990, 1012]);
    expect((await admin.from("instagram_connections").select("needs_reconnect_at").eq("id", conn!.id).single()).data!.needs_reconnect_at).toBeNull();

    // The team reads it; the client doesn't; nobody signed in writes it.
    const staff = await signIn(frank.staffEmail, frank.staffPassword);
    expect((await staff.from("instagram_daily_counts").select("on_date").eq("client_id", frank.clientId)).data).toHaveLength(2);
    expect((await staff.from("instagram_daily_counts").update({ followers_count: 1 }).eq("client_id", frank.clientId)).error).not.toBeNull();
    expect((await staff.from("instagram_daily_counts").delete().eq("client_id", frank.clientId)).error).not.toBeNull();
    const client = await signIn(frank.clientEmail, frank.clientPassword);
    expect((await client.from("instagram_daily_counts").select("on_date").eq("client_id", frank.clientId)).data).toEqual([]);

    // Its access ended: marked for reconnecting, and left alone after.
    answer = "gone";
    expect((await logDailyCounts(admin, frank.agencyId)).failed).toBe(1);
    expect(await logDailyCounts(admin, frank.agencyId)).toEqual({ accounts: 0, saved: 0, failed: 0 });

    // The same account reconnected carries on; another in its place starts
    // afresh, with today's.
    const connect = (user_id: string, followers_count: number) =>
      saveConnection(admin, {
        clientId: frank.clientId,
        profile: { user_id, id: `scoped-${user_id}`, username: "e2e_growth", followers_count, follows_count: 1, media_count: 2 } as Parameters<typeof saveConnection>[1]["profile"],
        token: "e2e-token",
        expiresAt: expires,
        connectedByName: "E2E Staff",
      });
    await connect("17841400000000237", 1020);
    expect((await rows())!.map((r) => r.followers_count)).toEqual([990, 1020]);
    await connect("17841400000000999", 7);
    expect((await rows())!.map((r) => r.followers_count)).toEqual([7]);

    // Disconnected, as the privacy policy says: its history goes too.
    await admin.from("instagram_connections").delete().eq("client_id", frank.clientId);
    expect(await rows()).toEqual([]);
  } finally {
    globalThis.fetch = realFetch;
  }
});
