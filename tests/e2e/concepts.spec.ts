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
  await expect(page.getByRole("link", { name: "Concept Generator", exact: true })).toHaveCount(0);
  await page.goto(url);
  await expect(page.getByText("The concept generator is on the Agency and Enterprise plans.")).toBeVisible({ timeout: 20_000 });

  // On Agency, with Discovery empty: what's missing, and no generating.
  await admin.from("agencies").update({ plan: "agency" }).eq("id", frank.agencyId);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.getByRole("link", { name: "Concept Generator", exact: true }).click();
  await page.waitForURL(url);
  await expect(page.locator(".kb-gate")).toContainText("Before Frank can suggest concepts", { timeout: 20_000 });
  await expect(page.getByRole("button", { name: "+ New Ideas" })).toBeDisabled();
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
  const toi = card.getByRole("radiogroup", { name: "Text on Image" }).getByRole("radio");
  await expect(toi.locator("span:nth-child(2)")).toHaveText(["Happy Diwali", "Bright Diwali", "From our family"]);
  await expect(toi.first()).toHaveAttribute("aria-checked", "true");
  await expect(card.locator(".concept-chain")).toContainText("Lever Liking");
  await expect(card).toContainText("Proof Bank: Certificates");
  await expect(card.locator(".concept-flag")).toHaveText("Not in the Proof Bank: small squads");
  // A written-up concept is a Concept, on its own tab (decided directly,
  // 5 Dec 2026), the page opening there with no ideas waiting.
  await expect(card.locator(".concept-label")).toHaveText("Concept");
  await expect(page.getByRole("tab", { name: /Concepts/ })).toHaveAttribute("aria-selected", "true");
  // Its request, with every idea dealt with, under Ideas' Past Requests,
  // folded (decided directly, 5 Dec 2026); the dates Frank considered in its
  // menu.
  await page.getByRole("tab", { name: /Ideas/ }).click();
  const set = page.locator(".idea-set", { hasText: "Nov 2026" });
  await expect(set).toBeHidden();
  await page.getByText("Past Requests (1)").click();
  await expect(set).toContainText("1 in Concepts");
  await expect(set).not.toContainText("to decide");
  await set.getByTitle("Request options").click();
  await set.getByRole("button", { name: "Dates Frank Considered" }).click();
  await expect(set.locator(".concept-dates li")).toHaveText("Diwali · 2026-11-08 · used: Big");
  // Its title, and a link straight to the client's Knowledge (direct instruction).
  await expect(page.getByRole("heading", { name: "Concept Generator", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Knowledge", exact: true })).toHaveAttribute("href", `/clients/${frank.clientId}/settings/knowledge`);

  // Asked from New Ideas, a window; it closes once they're on their way.
  await page.getByRole("button", { name: "+ New Ideas" }).click();
  const ask = page.getByRole("dialog", { name: "New Ideas" });
  await ask.getByRole("button", { name: "Facebook" }).click();
  await ask.getByLabel("How Many").fill("3");
  await ask.getByLabel(/A Rough Idea/).fill("Coaches for Diwali");
  await ask.getByRole("button", { name: /^Suggest 3 Ideas/ }).click();
  await expect.poll(() => sent.length).toBe(1);
  await expect(ask).toHaveCount(0);
  expect(sent[0]).toMatchObject({ projectId: frank.projectId, quantity: 3, platforms: ["instagram", "facebook"], idea: "Coaches for Diwali", date: null });

  // A client can't read them.
  const c = anon();
  await c.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  expect((await c.from("concepts").select("id").eq("client_id", frank.clientId)).data).toEqual([]);
  expect((await c.from("concept_requests").select("id").eq("client_id", frank.clientId)).data).toEqual([]);
});

// Reviewing (phase178, the brief): thumbs, tags, a note and the picked
// options are kept; an edit keeps Frank's version; selected concepts go into
// the planner as posts at Concept, with the brief; Regenerate is refused for
// one already added (before any AI call).
test("rating, picking, editing and adding concepts to the planner", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("agencies").update({ plan: "agency" }).eq("id", frank.agencyId);
  await fillGate(frank);
  const s = anon();
  await s.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data: req } = await s
    .from("concept_requests")
    .insert({ client_id: frank.clientId, project_id: frank.projectId, month: "2026-12-01", quantity: 1, platforms: ["instagram"] })
    .select("id")
    .single();
  const { data: concept } = await s
    .from("concepts")
    .insert({
      request_id: req!.id,
      client_id: frank.clientId,
      slot_date: "2026-12-05",
      slot_time: "18:00",
      platform: "instagram",
      format: "ig_reel",
      title: "Rain can't stop us",
      visual_concept: "Kids on indoor turf in the rain.",
      text_on_image: ["Rain outside. Training inside.", "Monsoon? We play on.", "Never miss a session"],
      copy_options: ["Caption one.", "Caption two.", "Caption three."],
      approach_notes: "Uninterrupted training.",
      chain: { feature: "Indoor turf", levers: ["Authority"], funnel: "awareness" },
      critic: { score: 7, verdict: "keep", reasoning: "Clear." },
    })
    .select("id")
    .single();
  const row = async () =>
    (await admin.from("concepts").select("rating, tags, note, picked_toi, picked_copy, title, original, creative_id, added_at").eq("id", concept!.id).single()).data!;
  // A second, later, added by ticking it in the list.
  await s.from("concepts").insert({ request_id: req!.id, client_id: frank.clientId, slot_date: "2026-12-20", title: "Second Concept", text_on_image: [], copy_options: [], chain: {}, critic: { score: 8, verdict: "keep" } });

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/concepts`);
  // The list beside the one open in full, the earliest first.
  await expect(page.locator(".concept-li b")).toHaveText(["Rain can't stop us", "Second Concept"], { timeout: 20_000 });
  const card = page.locator(".concept-card").first();
  await expect(card).toContainText("Rain can't stop us");
  await card.getByRole("button", { name: "Thumbs down" }).click();
  await card.getByRole("button", { name: "Weak hook" }).click();
  await card.getByLabel("Note").fill("Lean on the coaches");
  await page.locator("h1").click();
  await card.getByRole("radiogroup", { name: "Text on Image" }).getByRole("radio").nth(2).click();
  await card.getByRole("radiogroup", { name: "Caption" }).getByRole("radio").nth(1).click();
  await expect.poll(row).toMatchObject({ rating: -1, tags: ["Weak hook"], note: "Lean on the coaches", picked_toi: 2, picked_copy: 1 });
  // A thumbs up offers its own tags, and clears the others.
  await card.getByRole("button", { name: "Thumbs up" }).click();
  await expect(card.getByRole("button", { name: "Great hook" })).toBeVisible();
  await expect.poll(row).toMatchObject({ rating: 1, tags: [] });
  // Who did what (phase180).
  await expect(card.locator(".concept-by")).toHaveText("Thumbs up from E2E Staff");

  // Its actions on one line, each button's words on one line (direct
  // instruction, 7 Dec 2026); its feedback for Frank labelled as such.
  const acts = card.locator(".concept-acts-row .btn");
  await expect(acts).toHaveText(["Add to Table", "Edit", "Save"]);
  const tops = await acts.evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  for (const h of await acts.evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height))) expect(h).toBeLessThan(40);
  await expect(card.getByRole("region", { name: "Feedback for Frank" })).toContainText("Frank reads your thumbs, reasons and feedback when it regenerates a new version.");
  // Regenerate with Feedback saves a note typed but not yet left, first.
  let noteAtRegenerate: string | null | undefined;
  await page.route("**/api/ai/concepts/regenerate", async (route) => {
    noteAtRegenerate = (await row()).note;
    await route.fulfill({ status: 502, json: { error: "Not in tests" } });
  });
  await card.getByLabel("Note").fill("Show the coaches");
  await card.getByRole("button", { name: "Regenerate with Feedback" }).click();
  await expect.poll(() => noteAtRegenerate).toBe("Show the coaches");
  await page.unroute("**/api/ai/concepts/regenerate");

  await card.getByRole("button", { name: "Edit" }).click();
  const editing = page.locator(".concept-card", { has: page.locator(".concept-edit") });
  await editing.getByLabel("Title").fill("Rain can't stop our coaches");
  await editing.getByRole("button", { name: "Save", exact: true }).click();
  await expect(card.locator(".tag", { hasText: "Edited" })).toBeVisible();
  await expect(card.locator(".concept-by")).toHaveText("Thumbs up from E2E Staff · Edited by E2E Staff");
  await expect.poll(async () => (await row()).original?.title).toBe("Rain can't stop us");

  // Add to Table on the concept: it moves to In the Table, the next one open.
  await card.getByRole("button", { name: "Add to Table" }).click();
  await expect(page.getByText("1 added to the Table at Concept.")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".concept-li b")).toHaveText(["Second Concept"]);
  await expect(page.getByRole("tab", { name: /In the Table/ })).toContainText("1");
  const { data: post } = await admin.from("creatives").select("id, stage, format, concept, slide_text, scheduled_at").eq("id", (await row()).creative_id!).single();
  expect(post).toMatchObject({ stage: 1, format: "ig_reel", slide_text: ["Never miss a session"] });
  expect(post!.concept).toBe("Kids on indoor turf in the rain.\n\nCaption: Caption two.\n\nApproach: Uninterrupted training.");
  expect((await admin.from("copy_versions").select("id").eq("creative_id", post!.id)).data).toEqual([]);

  // Ticked in the list, then added together.
  await page.getByLabel("Tick Second Concept").check();
  await page.getByRole("button", { name: "Add Ticked to Table (1)" }).click();
  await expect(page.getByText("No concepts waiting")).toBeVisible({ timeout: 20_000 });
  // In the Table: a line each, who added it, and the way to the post.
  await page.getByRole("tab", { name: /In the Table/ }).click();
  const line = page.locator(".added-list li", { hasText: "Rain can't stop our coaches" });
  await expect(line).toContainText("Added by E2E Staff");
  await expect(line.getByRole("link", { name: "Open the post" })).toHaveAttribute("href", `/creatives/${post!.id}?from=concepts`);
  await expect(page.locator(".added-list li")).toHaveCount(2);
  // Opened from here, the post's way back is to here (direct instruction,
  // 5 Dec 2026), back on In the Table; opened otherwise, to the project.
  await line.getByRole("link", { name: "Open the post" }).click();
  const backLink = page.locator(".revback");
  await expect(backLink).toHaveText("Concept Generator", { timeout: 20_000 });
  await backLink.click();
  await expect(page.getByRole("tab", { name: /In the Table/ })).toHaveAttribute("aria-selected", "true", { timeout: 20_000 });
  await page.goto(`${APP_URL}/creatives/${post!.id}`);
  await expect(backLink).toHaveText("E2E Test Project", { timeout: 20_000 });

  // Already added: no Regenerate, and the route refuses before calling a model.
  const refused = await page.request.post(`${APP_URL}/api/ai/concepts/regenerate`, { data: { conceptId: concept!.id } });
  expect(refused.status()).toBe(409);
  expect((await refused.json()).error).toBe("This concept is already in the planner");
});

// Ideas before concepts (phase179, decided directly): tick, Save or Dismiss
// each; Write Up Ticked sends only the ticked (the tick is the stored OK);
// Write Up on one card ticks it and sends it alone; More Ideas replaces
// dismissed ones; the routes refuse what they can't use before any AI call.
test("ideas are ticked, saved or dismissed, and only the ticked are written up", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("agencies").update({ plan: "agency" }).eq("id", frank.agencyId);
  await fillGate(frank);
  const s = anon();
  await s.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data: req } = await s
    .from("concept_requests")
    .insert({
      client_id: frank.clientId,
      project_id: frank.projectId,
      month: "2026-12-01",
      quantity: 3,
      platforms: ["instagram"],
      created_by: (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id,
    })
    .select("id")
    .single();
  const idea = (position: number, title: string) => ({
    request_id: req!.id,
    client_id: frank.clientId,
    position,
    slot_date: `2026-12-0${position + 1}`,
    slot_time: "10:00",
    platform: "instagram",
    format: "ig_feed",
    title,
    chain: { feature: "Coaches", wiifm: "Better coaching", levers: ["Authority"], funnel: "awareness", angle: `${title}, in a line.` },
    state: "idea",
  });
  const { data: ideas } = await s.from("concepts").insert([idea(0, "Coach Drills"), idea(1, "Parent Questions"), idea(2, "Ground Poll")]).select("id, title");
  const id = (t: string) => ideas!.find((i) => i.title === t)!.id;
  const states = async () =>
    Object.fromEntries(((await admin.from("concepts").select("title, state, tags").eq("request_id", req!.id)).data ?? []).map((r) => [r.title, [r.state, r.tags]]));

  const sent: unknown[] = [];
  await page.route("**/api/ai/concepts/write", async (r) => {
    sent.push(r.request().postDataJSON());
    await r.fulfill({ json: { written: 1 } });
  });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/concepts`);
  const card = (t: string) => page.locator(".idea-card", { hasText: t });
  await expect(card("Coach Drills")).toContainText("Coach Drills, in a line.", { timeout: 20_000 });
  await expect(page.getByRole("button", { name: /^Write Up \d+ Ticked/ })).toHaveCount(0);
  await expect(page.locator(".idea-set-h")).toContainText("by E2E Staff");
  // Why This folds the chain away until asked.
  await expect(card("Coach Drills").locator(".concept-chain")).toBeHidden();
  await card("Coach Drills").getByText("Why This").click();
  await expect(card("Coach Drills").locator(".concept-chain")).toContainText("WIIFM Better coaching");
  await card("Coach Drills").getByLabel("Tick Coach Drills").check();
  // Save (phase182): into my folder, out of the set.
  // Save says what it does (reported directly, 7 Dec 2026: Saved was unclear).
  await expect(card("Parent Questions").getByRole("button", { name: "Save", exact: true })).toHaveAttribute("title", "Set it aside for later, in your folder on Saved");
  await card("Parent Questions").getByRole("button", { name: "Save", exact: true }).click();
  await card("Ground Poll").getByRole("button", { name: "Dismiss" }).click();
  await expect(card("Coach Drills").locator(".concept-by")).toHaveText("Ticked by E2E Staff");
  await expect(page.locator(".idea-set .idea-card", { hasText: "Parent Questions" })).toHaveCount(0);
  await expect(page.locator(".idea-set-h")).toContainText("1 saved");
  // In Saved, my folder, open.
  await page.getByRole("tab", { name: /Saved/ }).click();
  const folder = page.locator(".saved-ideas");
  await expect(folder.getByRole("button", { name: "E2E Staff · 1" })).toHaveAttribute("aria-pressed", "true");
  // What Saved is, at its top.
  await expect(folder.locator(".saved-what")).toContainText("Ideas and concepts set aside for later");
  await expect(folder.locator(".saved-what")).toContainText("Unsave puts it back in Ideas or Concepts");
  await expect(folder.locator(".idea-card", { hasText: "Parent Questions" })).toBeVisible();
  await page.getByRole("tab", { name: /Ideas/ }).click();
  await page.locator(".idea-dismissed-list summary").click();
  await page.locator(".idea-dismissed").getByRole("button", { name: "Doesn't fit the date" }).click();
  await expect.poll(states).toEqual({ "Coach Drills": ["ok", []], "Parent Questions": ["idea", []], "Ground Poll": ["dismissed", ["Doesn't fit the date"]] });
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  expect((await admin.from("concepts").select("saved_by").eq("id", id("Parent Questions")).single()).data!.saved_by).toBe(staffId);
  await expect(page.getByRole("button", { name: /^More Ideas \(1\)/ })).toBeEnabled();

  await page.getByRole("button", { name: "Write Up 1 Ticked" }).click();
  await expect.poll(() => sent).toEqual([{ conceptIds: [id("Coach Drills")] }]);

  // Undo brings a dismissed idea back.
  await page.locator(".idea-dismissed").getByRole("button", { name: "Undo" }).click();
  await expect(card("Ground Poll")).toBeVisible();
  await expect.poll(async () => (await states())["Ground Poll"]).toEqual(["idea", []]);

  // Refused before any AI call: an idea neither ticked nor saved isn't
  // written up; More Ideas with nothing dismissed; Regenerate on an idea.
  const call = (path: string, data: unknown) => page.request.post(`${APP_URL}/api/ai/concepts/${path}`, { data });
  expect((await call("write", { conceptIds: [id("Ground Poll")] })).status()).toBe(409);
  expect((await call("more", { requestId: req!.id })).status()).toBe(409);
  expect((await call("regenerate", { conceptId: id("Ground Poll") })).status()).toBe(409);

  // Write Up on a card: ticked, then sent on its own. While it's writing
  // (slowed here), nothing can send it again (reported directly, 5 Dec
  // 2026): Write Up Ticked waits, and the card's own buttons are off.
  await page.unroute("**/api/ai/concepts/write");
  let release = () => {};
  await page.route("**/api/ai/concepts/write", async (r) => {
    sent.push(r.request().postDataJSON());
    await new Promise<void>((done) => (release = done));
    await r.fulfill({ json: { written: 1 } });
  });
  await card("Ground Poll").getByRole("button", { name: "Write Up" }).click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]).toEqual({ conceptIds: [id("Ground Poll")] });
  await expect(card("Ground Poll").getByRole("button", { name: "Writing it up…" })).toBeDisabled();
  await expect(card("Ground Poll").getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await expect(card("Ground Poll").getByLabel("Tick Ground Poll")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Writing them up…" })).toBeDisabled();
  await expect(page.getByText("Writing and checking it.")).toBeVisible();
  release();
  await expect(card("Ground Poll").getByRole("button", { name: "Write Up" })).toBeEnabled();
  expect(sent).toHaveLength(2);
  await expect.poll(async () => (await states())["Ground Poll"]).toEqual(["ok", []]);
});

// Hide and Delete a set (phase181, decided directly: both). Hide is anyone
// on the team's, kept and undoable; Delete is Owners' and Admins', for
// good, posts already in the planner staying.
test("a set is hidden and shown again, or deleted by an Admin; a User can't delete", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("agencies").update({ plan: "agency" }).eq("id", frank.agencyId);
  await fillGate(frank);
  const s = anon();
  await s.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const set = async (month: string, title: string) => {
    const { data: req } = await s
      .from("concept_requests")
      .insert({ client_id: frank.clientId, project_id: frank.projectId, month, quantity: 1, platforms: ["instagram"] })
      .select("id")
      .single();
    await s.from("concepts").insert({ request_id: req!.id, client_id: frank.clientId, title, state: "idea", chain: { angle: `${title}.` } });
    return req!.id;
  };
  const dec = await set("2026-12-01", "December Idea");
  const jan = await set("2027-01-01", "January Idea");

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/concepts`);
  const block = (t: string) => page.locator(".idea-set", { hasText: t });
  // Hide, Show and Delete are in each set's menu (decided directly, 5 Dec 2026).
  const menu = async (t: string, item: string) => {
    await block(t).getByTitle("Request options").click();
    await block(t).getByRole("button", { name: item }).click();
  };
  await expect(block("Jan 2027")).toBeVisible({ timeout: 20_000 });

  // Hide: gone from view, kept, and back on asking.
  await menu("Dec 2026", "Hide Request");
  await expect(block("Dec 2026")).toHaveCount(0);
  expect((await admin.from("concept_requests").select("hidden_at").eq("id", dec).single()).data!.hidden_at).not.toBeNull();
  await page.getByRole("button", { name: "Show hidden requests (1)" }).click();
  await expect(block("Dec 2026").locator(".tag", { hasText: "Hidden" })).toBeVisible();
  await menu("Dec 2026", "Show Request");
  await expect.poll(async () => (await admin.from("concept_requests").select("hidden_at").eq("id", dec).single()).data!.hidden_at).toBeNull();

  // Delete, confirmed: the set and its ideas are gone.
  await menu("Jan 2027", "Delete Request");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(block("Jan 2027")).toHaveCount(0);
  expect((await admin.from("concept_requests").select("id").eq("id", jan)).data).toEqual([]);
  expect((await admin.from("concepts").select("id").eq("request_id", jan)).data).toEqual([]);

  // A User sees Hide but not Delete, and the database refuses them.
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: m } = await admin.from("memberships").update({ role: "user" }).eq("user_id", staffId).eq("agency_id", frank.agencyId).select("id").single();
  await admin.from("staff_client_access").insert({ membership_id: m!.id, client_id: frank.clientId });
  await page.reload();
  await block("Dec 2026").getByTitle("Request options").click({ timeout: 20_000 });
  await expect(block("Dec 2026").getByRole("button", { name: "Hide Request" })).toBeVisible();
  await expect(block("Dec 2026").getByRole("button", { name: "Delete Request" })).toHaveCount(0);
  const u = anon();
  await u.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  expect((await u.from("concept_requests").delete().eq("id", dec).select("id")).data ?? []).toEqual([]);
  expect((await admin.from("concept_requests").select("id").eq("id", dec)).data).toHaveLength(1);
});

// Saved Ideas (phase182, decided directly): a folder each, open to all;
// saving is into your own; unsaving is the owner's or an Owner's or Admin's;
// a deleted set leaves its saved ideas in their folders.
test("folders: saved ideas outlive their set; only the owner or an Admin unsaves", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("agencies").update({ plan: "agency" }).eq("id", frank.agencyId);
  await fillGate(frank);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const clientId = (await admin.from("users").select("id").eq("email", frank.clientEmail).single()).data!.id;
  const s = anon();
  await s.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data: req } = await s
    .from("concept_requests")
    .insert({ client_id: frank.clientId, project_id: frank.projectId, month: "2026-12-01", quantity: 2, platforms: ["instagram"] })
    .select("id")
    .single();
  const { data: rows } = await s
    .from("concepts")
    .insert([
      { request_id: req!.id, client_id: frank.clientId, title: "Mine To Keep", state: "idea", chain: { angle: "Mine." } },
      { request_id: req!.id, client_id: frank.clientId, title: "Someone Else's", state: "idea", chain: { angle: "Theirs." } },
    ])
    .select("id, title");
  const id = (t: string) => rows!.find((r) => r.title === t)!.id;
  // My own folder: yes. Someone else's: refused by the database.
  expect((await s.from("concepts").update({ saved_by: staffId, saved_at: new Date().toISOString() }).eq("id", id("Mine To Keep")).select("id")).error).toBeNull();
  const into = await s.from("concepts").update({ saved_by: clientId, saved_at: new Date().toISOString() }).eq("id", id("Someone Else's")).select("id");
  expect(into.error?.message).toContain("You can only save ideas into your own folder");
  // Put in another person's folder (as they would have).
  await admin.from("concepts").update({ saved_by: clientId, saved_at: new Date().toISOString() }).eq("id", id("Someone Else's"));
  expect((await s.from("concepts").select("project_id").eq("id", id("Mine To Keep")).single()).data!.project_id).toBe(frank.projectId);

  // Deleting the set (an Admin) leaves both in their folders.
  expect((await s.from("concept_requests").delete().eq("id", req!.id).select("id")).data).toHaveLength(1);
  expect((await admin.from("concepts").select("request_id").in("id", [id("Mine To Keep"), id("Someone Else's")])).data).toEqual([{ request_id: null }, { request_id: null }]);

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/concepts`);
  await page.getByRole("tab", { name: /Saved/ }).click({ timeout: 20_000 });
  const saved = page.locator(".saved-ideas");
  await expect(saved.getByRole("button", { name: "E2E Staff · 1" })).toBeVisible({ timeout: 20_000 });
  await saved.getByRole("button", { name: "E2E Staff · 1" }).click();
  await expect(saved.locator(".idea-card", { hasText: "Mine To Keep" }).getByRole("button", { name: "Write Up" })).toBeVisible();
  await expect(saved.locator(".idea-card", { hasText: "Mine To Keep" }).getByRole("button", { name: "Unsave" })).toBeVisible();
  // Another's folder is open to see; an Admin may unsave from it.
  await saved.getByRole("button", { name: /· 1$/ }).nth(1).click();
  await expect(saved.locator(".idea-card", { hasText: "Someone Else's" }).getByRole("button", { name: "Unsave" })).toBeVisible();

  // A User sees it but can't unsave it, here or in the database.
  const { data: m } = await admin.from("memberships").update({ role: "user" }).eq("user_id", staffId).eq("agency_id", frank.agencyId).select("id").single();
  await admin.from("staff_client_access").insert({ membership_id: m!.id, client_id: frank.clientId });
  await page.reload();
  await page.getByRole("tab", { name: /Saved/ }).click({ timeout: 20_000 });
  await saved.getByRole("button", { name: /· 1$/ }).nth(1).click({ timeout: 20_000 });
  await expect(saved.locator(".idea-card", { hasText: "Someone Else's" })).toBeVisible();
  await expect(saved.locator(".idea-card", { hasText: "Someone Else's" }).getByRole("button", { name: "Unsave" })).toHaveCount(0);
  const u = anon();
  await u.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const out = await u.from("concepts").update({ saved_by: null, saved_at: null }).eq("id", id("Someone Else's")).select("id");
  expect(out.error?.message).toContain("Only its owner, or an Owner or Admin");
  // Their own, they can.
  await saved.getByRole("button", { name: "E2E Staff · 1" }).click();
  await saved.locator(".idea-card", { hasText: "Mine To Keep" }).getByRole("button", { name: "Unsave" }).click();
  await expect.poll(async () => (await admin.from("concepts").select("saved_at").eq("id", id("Mine To Keep")).single()).data!.saved_at).toBeNull();
});

// A request with every idea dealt with (saved, written up, added or
// dismissed) moves into Past Requests, folded at the foot of Ideas
// (decided directly, 5 Dec 2026).
test("a request with every idea dealt with moves to Past Requests", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await admin.from("agencies").update({ plan: "agency" }).eq("id", frank.agencyId);
  await fillGate(frank);
  const s = anon();
  await s.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data: req } = await s
    .from("concept_requests")
    .insert({ client_id: frank.clientId, project_id: frank.projectId, month: "2026-12-01", quantity: 1, platforms: ["instagram"], idea: "Christmas" })
    .select("id")
    .single();
  await s.from("concepts").insert({ request_id: req!.id, client_id: frank.clientId, title: "Only Idea", state: "idea", chain: { angle: "Only Idea." } });

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/concepts`);
  const head = page.locator(".idea-set-h");
  await expect(head).toContainText("Dec 2026 · Christmas", { timeout: 20_000 });
  await expect(head).toContainText("1 idea to decide");
  await expect(page.locator(".past-requests")).toHaveCount(0);
  await page.locator(".idea-set .idea-card", { hasText: "Only Idea" }).getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("No ideas waiting")).toBeVisible();
  await expect(head).toBeHidden();
  await page.getByText("Past Requests (1)").click();
  await expect(head).toContainText("Dec 2026 · Christmas");
  await expect(head).toContainText("1 saved");
  await expect(head).not.toContainText("to decide");
});

// Something to build on (phase193, decided directly): files uploaded in New
// Ideas go with the request; cancelling or removing one clears it away; a
// request shows what Frank was given and its note; deleting a request
// deletes its uploads. Frank's answer stood in for (the route), never a
// live one; a file that isn't an image or PDF is refused before any AI call.
test("files to build on: uploaded, sent, shown with Frank's note, and cleared away", async ({ page, browser, frank }) => {
  test.setTimeout(120_000);
  await admin.from("agencies").update({ plan: "agency" }).eq("id", frank.agencyId);
  await fillGate(frank);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  const pdf = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 10 10]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF");
  const assetIdsNamed = async (name: string) => ((await admin.from("assets").select("id").eq("agency_id", frank.agencyId).eq("filename", name)).data ?? []).map((a) => a.id as string);

  const sent: { referenceAssetIds?: string[] }[] = [];
  await page.route("**/api/ai/concepts", async (r) => {
    sent.push(r.request().postDataJSON());
    await r.fulfill({ json: { requestId: "x", count: 0, skipped: ["Long deck"] } });
  });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/concepts`);
  await page.getByRole("button", { name: "+ New Ideas" }).click({ timeout: 20_000 });
  const ask = page.getByRole("dialog", { name: "New Ideas" });

  // Cancelled: the upload is cleared away.
  await ask.locator("#cFiles").setInputFiles({ name: "cancelled.png", mimeType: "image/png", buffer: png });
  await expect(ask.locator(".ref-files li", { hasText: "cancelled.png" })).toBeVisible();
  await expect.poll(() => assetIdsNamed("cancelled.png")).toHaveLength(1);
  await ask.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect.poll(() => assetIdsNamed("cancelled.png")).toHaveLength(0);

  // Two uploaded, one removed: the other goes with the request.
  await page.getByRole("button", { name: "+ New Ideas" }).click();
  await ask.locator("#cFiles").setInputFiles([
    { name: "gift-box.png", mimeType: "image/png", buffer: png },
    { name: "brand-deck.pdf", mimeType: "application/pdf", buffer: pdf },
  ]);
  await expect(ask.locator(".ref-files li")).toHaveCount(2);
  await expect(ask.locator(".ref-files li", { hasText: "gift-box.png" }).locator("img")).toBeVisible();
  await expect(ask.locator(".ref-files li", { hasText: "brand-deck.pdf" }).locator(".ref-pdf")).toHaveText("PDF");
  await ask.getByRole("button", { name: "Remove brand-deck.pdf" }).click();
  await expect(ask.locator(".ref-files li")).toHaveCount(1);
  await expect.poll(() => assetIdsNamed("brand-deck.pdf")).toHaveLength(0);
  // A file that isn't an image or PDF is refused on the page.
  await ask.locator("#cFiles").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(ask.getByText("notes.txt: files to build on can be images (JPG, PNG, GIF, WebP) or PDFs.")).toBeVisible();
  await ask.getByRole("button", { name: /^Suggest 8 Ideas/ }).click();
  await expect.poll(() => sent.length).toBe(1);
  const [gift] = await assetIdsNamed("gift-box.png");
  expect(sent[0].referenceAssetIds).toEqual([gift]);
  // What Frank couldn't read is named.
  await expect(page.getByText("Frank couldn’t read Long deck")).toBeVisible();

  // The route refuses an upload that isn't an image or PDF, before any AI.
  const { data: txt } = await admin
    .from("assets")
    .insert({
      agency_id: frank.agencyId,
      storage_key: `${frank.agencyId}/concept-references/x-notes.txt`,
      filename: "notes.txt",
      mime_type: "text/plain",
      bytes: 2,
      created_by: (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id,
    })
    .select("id")
    .single();
  await page.unroute("**/api/ai/concepts");
  const refused = await page.request.post(`${APP_URL}/api/ai/concepts`, {
    data: { projectId: frank.projectId, month: "2026-12-01", quantity: 1, platforms: ["instagram"], referenceAssetIds: [txt!.id] },
  });
  expect(refused.status()).toBe(400);

  // A request as planning keeps it: the upload and Frank's note.
  const s = anon();
  await s.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data: req, error } = await s
    .from("concept_requests")
    .insert({ client_id: frank.clientId, project_id: frank.projectId, month: "2026-12-01", quantity: 1, platforms: ["instagram"], idea: "Gifts", reference_note: "A red kraft gift box, hand-lettered type, warm daylight.", reference_asset_ids: [gift] })
    .select("id")
    .single();
  expect(error).toBeNull();
  await s.from("concepts").insert({ request_id: req!.id, client_id: frank.clientId, title: "Gift Idea", state: "idea", chain: { angle: "A gift." } });
  // A client can't see the request, or clear its upload away.
  const c = anon();
  await c.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  expect((await c.from("concept_requests").select("reference_asset_ids").eq("id", req!.id)).data).toEqual([]);

  await page.reload();
  const set = page.locator(".idea-set", { hasText: "Dec 2026 · Gifts" });
  await set.getByTitle("Request options").click({ timeout: 20_000 });
  await set.getByRole("button", { name: "What Frank Was Given" }).click();
  await expect(set.locator(".ref-given .ref-name")).toHaveText("gift-box.png");
  await expect(set.locator(".ref-given img")).toBeVisible();
  await expect(set.locator(".ref-note")).toContainText("A red kraft gift box, hand-lettered type, warm daylight.");

  // Someone else (a client, signed in) can't clear it away.
  const other = await browser.newContext();
  try {
    const cp = await other.newPage();
    await frank.loginAsClient(cp);
    const tried = await cp.request.post(`${APP_URL}/api/concepts/files`, { data: { discardAssetIds: [gift] } });
    expect(await tried.json()).toEqual({ removed: 0 });
    expect(await assetIdsNamed("gift-box.png")).toEqual([gift]);
  } finally {
    await other.close();
  }
  // Listed by a request, it can't be discarded as unused, even by its uploader.
  const kept = await page.request.post(`${APP_URL}/api/concepts/files`, { data: { discardAssetIds: [gift] } });
  expect(kept.status()).toBe(409);
  // Deleted (an Admin), its upload and file go with it.
  const key = (await admin.from("assets").select("storage_key").eq("id", gift).single()).data!.storage_key as string;
  await set.getByTitle("Request options").click();
  await set.getByRole("button", { name: "Delete Request" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(set).toHaveCount(0, { timeout: 20_000 });
  await expect.poll(() => assetIdsNamed("gift-box.png")).toHaveLength(0);
  expect((await admin.storage.from("assets").list(key.split("/").slice(0, -1).join("/"), { search: key.split("/").pop() })).data).toEqual([]);
  await admin.from("assets").delete().eq("id", txt!.id);
});
