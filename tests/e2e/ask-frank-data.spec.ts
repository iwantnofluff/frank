import { createClient } from "@supabase/supabase-js";
import { test, expect } from "./fixtures";
import { loadWorkspaceFacts } from "../../lib/ai/load-workspace-facts";

// Ask Frank about the workspace's data (phase203, decided directly 7 Dec
// 2026): a team member's question answered from what they can see, on the
// workspace's model, counted towards its AI requests. The answer is stubbed
// (a live AI answer is never asserted on); what Frank is given is read
// through real sessions.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("a data answer says it's looking, links its posts and says it used an AI request", async ({ page, frank }) => {
  let asked: { timeZone?: string } = {};
  const answer = `One post was added today: [E2E Test Creative](/creatives/${frank.creativeId}), in Client Review.`;
  await page.route("**/api/ai/ask-frank", async (route) => {
    asked = route.request().postDataJSON();
    // Held a moment on its status, as the real one is while it reads.
    await new Promise((r) => setTimeout(r, 400));
    await route.fulfill({
      status: 200,
      contentType: "application/x-ndjson",
      body: [{ type: "status", text: "Looking through your workspace…" }, { type: "text", text: answer }, { type: "done", text: answer, counted: true }]
        .map((l) => JSON.stringify(l))
        .join("\n") + "\n",
    });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.getByRole("button", { name: "Ask Frank", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Ask Frank" });
  await panel.getByLabel("Ask Frank anything").fill("How many posts were added today?");
  await expect(panel.getByRole("button", { name: "Ask", exact: true })).toBeEnabled({ timeout: 20_000 });
  await panel.getByRole("button", { name: "Ask", exact: true }).click();
  // Their own time zone sent, for "today".
  await expect.poll(() => asked.timeZone).toBe(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await expect(panel.locator(".ask-note")).toHaveText("Answers come from Help and your workspace's work. Frank can get things wrong, so check anything important.");
  const a = panel.locator(".ask-a");
  await expect(a.locator(".ask-used")).toHaveText("Used 1 of your workspace’s AI requests");
  await a.getByRole("link", { name: "E2E Test Creative" }).click();
  await page.waitForURL(`**/creatives/${frank.creativeId}`);
});

test("Frank is given only what the asker can see", async ({ frank }) => {
  test.setTimeout(60_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: other } = await admin.from("clients").insert({ agency_id: frank.agencyId, name: "Other Client" }).select("id").single();
  const { data: project } = await admin.from("projects").insert({ client_id: other!.id, name: "Other Planner", delivery: "scheduled" }).select("id").single();
  await admin.from("creatives").insert({ project_id: project!.id, name: "Other Post", format: "ig_feed", stage: 4, created_by: staffId });
  const signIn = async (email: string, password: string) => {
    const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    await c.auth.signInWithPassword({ email, password });
    return c;
  };
  const names = async () => {
    const f = await loadWorkspaceFacts(await signIn(frank.staffEmail, frank.staffPassword), frank.agencyId, { analytics: true });
    return { clients: f.clients.map((c) => c.name).sort(), posts: f.posts.map((p) => p.name).sort() };
  };
  // Comments word for word and who wrote them, and the stage log behind
  // Analytics.
  await admin.from("comments").insert({ agency_id: frank.agencyId, creative_id: frank.creativeId, author_id: staffId, body: "Tighten the headline", visibility: "public" });
  const detail = async () => loadWorkspaceFacts(await signIn(frank.staffEmail, frank.staffPassword), frank.agencyId, { analytics: true });
  const asAdmin = await detail();
  expect(asAdmin.comments.map((c) => c.body)).toContain("Tighten the headline");
  expect(asAdmin.people?.find((p) => p.id === staffId)).toEqual({ id: staffId, name: "E2E Staff", side: "team" });
  expect(asAdmin.events?.length ?? 0).toBeGreaterThan(0);

  // An Admin: every client.
  expect(await names()).toEqual({ clients: ["E2E Test Client", "Other Client"], posts: ["E2E Test Creative", "Other Post"] });

  // A User given only the fixture's client: nothing of the other.
  const { data: m } = await admin.from("memberships").select("id").eq("agency_id", frank.agencyId).eq("user_id", staffId).is("client_id", null).single();
  await admin.from("memberships").update({ role: "user" }).eq("id", m!.id);
  await admin.from("staff_client_access").insert({ membership_id: m!.id, client_id: frank.clientId });
  try {
    expect(await names()).toEqual({ clients: ["E2E Test Client"], posts: ["E2E Test Creative"] });
    // Names still there for a User; the stage log not, even when asked for.
    const asUser = await detail();
    expect(asUser.people?.find((p) => p.id === staffId)?.name).toBe("E2E Staff");
    expect(asUser.comments.map((c) => c.body)).toContain("Tighten the headline");
    expect(asUser.events).toEqual([]);
  } finally {
    await admin.from("staff_client_access").delete().eq("membership_id", m!.id);
    await admin.from("memberships").update({ role: "admin" }).eq("id", m!.id);
  }

  // A client's own people get Help answers only (the route), and even read
  // as one of them it's their own client alone.
  const client = await signIn(frank.clientEmail, frank.clientPassword);
  const seen = await loadWorkspaceFacts(client, frank.agencyId, { analytics: false });
  expect(seen.clients.map((c) => c.name)).toEqual(["E2E Test Client"]);
});
