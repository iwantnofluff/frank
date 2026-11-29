import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// The concept generator (phase176, Phase 1c of its brief). Never a live AI
// answer here: concepts are seeded through the team's own session, and the
// generate route is stubbed or refused before it calls a model.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });

async function fillGate(frank: { agencyId: string; clientId: string; staffEmail: string }) {
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("knowledge_entries").update({ body: "Parents in Mumbai." }).eq("client_id", frank.clientId).eq("title", "Primary TG");
  await admin.from("knowledge_entries").insert(
    ["about", "vision_mission", "features", "tone", "competitors", "online_presence"].map((section) => ({
      agency_id: frank.agencyId,
      client_id: frank.clientId,
      section,
      kind: "text",
      title: section,
      body: "Written.",
      author_id: staffId,
    })),
  );
}

test("the gate and the plan keep the generator closed until it can run", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await frank.loginAsStaff(page);
  // A Content Planner's (decided directly: the project's, not the client's).
  const url = `${APP_URL}/projects/${frank.projectId}/concepts`;
  // Below Agency: no button on the planner, and the page says so.
  await admin.from("agencies").update({ plan: "starter" }).eq("id", frank.agencyId);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await expect(page.getByRole("button", { name: "Share Table" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("link", { name: "Concepts", exact: true })).toHaveCount(0);
  await page.goto(url);
  await expect(page.getByText("The concept generator is on the Agency and Enterprise plans.")).toBeVisible({ timeout: 20_000 });

  // On Agency, with Discovery empty: what's missing, and no generating.
  await admin.from("agencies").update({ plan: "agency" }).eq("id", frank.agencyId);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.getByRole("link", { name: "Concepts", exact: true }).click();
  await page.waitForURL(url);
  await expect(page.locator(".kb-gate")).toContainText("Before Frank can suggest concepts", { timeout: 20_000 });
  await expect(page.getByRole("button", { name: /^Suggest 8 Concepts/ })).toBeDisabled();
  const refused = await page.request.post(`${APP_URL}/api/ai/concepts`, {
    data: { projectId: frank.projectId, month: "2026-11-01", quantity: 2, platforms: ["instagram"] },
  });
  expect(refused.status()).toBe(409);
  expect((await refused.json()).missing).toEqual(["about", "vision_mission", "features", "audience", "tone", "competitors", "online_presence"]);
});

test("asking for concepts sends the choices; the cards show the chain, claims and critic", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("agencies").update({ plan: "agency" }).eq("id", frank.agencyId);
  await fillGate(frank);
  // Seeded as the team: a request and a concept the critic flagged.
  const s = anon();
  await s.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data: req, error } = await s
    .from("concept_requests")
    .insert({ client_id: frank.clientId, project_id: frank.projectId, month: "2026-11-01", quantity: 1, platforms: ["instagram"], dates: [{ name: "Diwali", date: "2026-11-08", why: "Big", use: true }] })
    .select("id")
    .single();
  expect(error).toBeNull();
  await s.from("concepts").insert({
    request_id: req!.id,
    client_id: frank.clientId,
    slot_date: "2026-11-08",
    slot_time: "18:00",
    platform: "instagram",
    format: "ig_reel",
    title: "Happy Diwali from the coaches",
    visual_concept: "Coaches with diyas.",
    text_on_image: ["Happy Diwali", "Bright Diwali", "From our family"],
    copy_options: ["One", "Two", "Three"],
    approach_notes: "A warm greeting.",
    chain: { feature: "Coaches", wiifm: "A family", bucket: "Festive", levers: ["Liking"], funnel: "retention", dateHook: "Diwali", claims: [{ claim: "UEFA C coaches", source: "P1", proof: { id: "P1", claim: "UEFA C coaches", source: "Certificates" } }] },
    critic: { score: 6, verdict: "rework", reasoning: "Timely, but one caption overclaims.", flags: ["Not in the Proof Bank: small squads"] },
  });

  const sent: unknown[] = [];
  await page.route("**/api/ai/concepts", async (r) => {
    sent.push(r.request().postDataJSON());
    await r.fulfill({ json: { requestId: req!.id, count: 1 } });
  });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/concepts`);
  const card = page.locator(".concept-card", { hasText: "Happy Diwali from the coaches" });
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card.locator(".concept-top .tag")).toHaveText("6/10 · Rework");
  await expect(card).toContainText("Sun 8 Nov · 18:00 · Instagram Reel");
  await expect(card.locator(".concept-opts").first().locator("li")).toHaveText(["Happy Diwali", "Bright Diwali", "From our family"]);
  await expect(card.locator(".concept-chain")).toContainText("Lever Liking");
  await expect(card).toContainText("Proof Bank: Certificates");
  await expect(card.locator(".concept-flag")).toHaveText("Not in the Proof Bank: small squads");
  await expect(page.locator(".concept-dates summary")).toHaveText("Dates Frank considered (1 used)");

  await page.getByRole("button", { name: "Facebook" }).click();
  await page.getByLabel("How Many").fill("3");
  await page.getByLabel(/A Rough Idea/).fill("Coaches for Diwali");
  await page.getByRole("button", { name: /^Suggest 3 Concepts/ }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ projectId: frank.projectId, quantity: 3, platforms: ["instagram", "facebook"], idea: "Coaches for Diwali", date: null });

  // A client can't read them.
  const c = anon();
  await c.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  expect((await c.from("concepts").select("id").eq("client_id", frank.clientId)).data).toEqual([]);
  expect((await c.from("concept_requests").select("id").eq("client_id", frank.clientId)).data).toEqual([]);
});
