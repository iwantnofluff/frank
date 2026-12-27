import { createClient } from "@supabase/supabase-js";
import type { Browser } from "@playwright/test";
import { test, expect, APP_URL, TOUR_SEEN } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function signedIn(email: string, password: string) {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return c;
}

// A second team member, signed in in their own browser.
async function teammate(browser: Browser, agencyId: string) {
  const email = "e2e-member-" + Date.now() + "@example.invalid";
  const password = "E2e-Second-Test-1234!";
  const { data: u } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const id = u.user!.id;
  await admin.from("users").insert({ tour_seen_at: TOUR_SEEN, team_role: "content", id, email, name: "Raj Second" });
  const { data: m } = await admin
    .from("memberships")
    .insert({ agency_id: agencyId, user_id: id, role: "admin", accepted_at: new Date().toISOString() })
    .select("id")
    .single();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(APP_URL + "/login");
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/(home|dashboard)$/);
  return {
    id,
    email,
    password,
    page,
    async remove() {
      await ctx.close();
      await admin.from("project_discussion").delete().eq("author_id", id);
      await admin.from("memberships").delete().eq("id", m!.id);
      await admin.from("users").delete().eq("id", id);
      await admin.auth.admin.deleteUser(id);
    },
  };
}

// A project's "…" menu (phase84, direct instruction): its Activity Log
// (what, by whom, when: what was already recorded and the log from phase84
// on), its Discussion (the team's threads, @mentions in the bell) and its
// Settings. The team only.
test("the Activity Log shows what happened, by whom, from the record and the new log", async ({ page, frank }) => {
  test.setTimeout(90_000);
  // Done the way the app does them, as the signed-in team member.
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  const edit = await staff.from("creatives").update({ concept: "A fresh concept" }).eq("id", frank.creativeId).select("id");
  expect(edit.data).toHaveLength(1);
  const rename = await staff.from("projects").update({ name: "Renamed Project" }).eq("id", frank.projectId).select("id");
  expect(rename.data).toHaveLength(1);
  await frank.insertCommentAsStaff("Can we try a warmer photo?", "private");

  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  // Discussion, Activity Log, Report and Settings: four icons, in that order, in
  // place of the "…" menu (direct instruction).
  await expect(page.locator(".pjlink")).toHaveCount(4);
  for (const [i, item] of ["Discussion", "Activity Log", "Report", "Settings"].entries()) {
    await expect(page.locator(".pjlink").nth(i)).toHaveAccessibleName(item);
    // All one size, the Report's link too.
    expect((await page.locator(".pjlink").nth(i).boundingBox())!.width).toBeCloseTo((await page.locator(".pjlink").first().boundingBox())!.width, 0);
  }
  await expect(page.getByRole("button", { name: "Project options" })).toHaveCount(0);
  await page.getByRole("button", { name: "Activity Log", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Activity log" });
  await expect(panel).toBeVisible();
  // The log from now on, by the signed-in person.
  await expect(panel.locator(".pj-act", { hasText: "edited" })).toContainText("E2E Staff edited E2E Test Creative: Concept");
  await expect(panel.locator(".pj-act", { hasText: "renamed" })).toContainText("E2E Staff renamed the project from “E2E Test Project” to “Renamed Project”");
  // And what was already recorded.
  await expect(panel.locator(".pj-act", { hasText: "internal comment" })).toContainText("E2E Staff from E2E Test Agency left an internal comment on E2E Test Creative: “Can we try a warmer photo?”");
  await expect(panel.locator(".pj-act", { hasText: "added" }).first()).toContainText("E2E Test Creative");
  await expect(panel.locator(".pj-daycard .panel-h b").first()).toHaveText("Today");
  await expect(panel.locator(".pj-title")).toHaveText("Renamed Project Activity Log");
  // The post links to it.
  await expect(panel.locator(".pj-act", { hasText: "edited" }).getByRole("link", { name: "E2E Test Creative" })).toHaveAttribute(
    "href",
    `/creatives/${frank.creativeId}`,
  );
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toHaveCount(0);

  // Settings opens the project's settings.
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Renamed Project" })).toBeVisible();
});

test("Discussion: a thread with a mention reaches the bell, replies arrive live, you edit and delete your own", async ({
  page,
  browser,
  frank,
}) => {
  test.setTimeout(150_000);
  const other = await teammate(browser, frank.agencyId);
  try {
    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${APP_URL}/projects/${frank.projectId}`);
    await page.getByRole("button", { name: "Discussion", exact: true }).click();
    const panel = page.getByRole("complementary", { name: "Discussion" });
    await expect(panel.getByText("No discussion yet.")).toBeVisible();

    // @ offers the project's team.
    const box = panel.getByLabel("New message");
    await box.pressSequentially("Shoot moved to Friday, @Raj");
    await panel.getByRole("option", { name: "@Raj Second" }).click();
    await box.pressSequentially("can you confirm?");
    await panel.getByRole("button", { name: "Post" }).click();
    const thread = panel.locator(".pj-thread").first();
    await expect(thread.locator(".pj-text")).toHaveText("Shoot moved to Friday, @Raj Second can you confirm?");
    await expect(thread.locator(".pj-mention")).toHaveText("@Raj Second");

    // Raj's bell has it, and it opens the Discussion.
    const b = other.page;
    await expect
      .poll(async () => (await admin.from("notifications").select("kind").eq("user_id", other.id)).data?.map((n) => n.kind), {
        timeout: 15_000,
      })
      .toEqual(["discussion_mention"]);
    await b.goto(APP_URL + "/dashboard");
    await b.getByRole("button", { name: /Notifications/ }).click();
    await b.locator(".nrow", { hasText: "mentioned you in" }).click();
    await b.waitForURL(`**/projects/${frank.projectId}?panel=discussion`);
    const bPanel = b.getByRole("complementary", { name: "Discussion" });
    await expect(bPanel.locator(".pj-text").first()).toContainText("Shoot moved to Friday");

    // Raj replies; it shows on the first page without a reload.
    await bPanel.getByLabel("Reply").fill("Confirmed, Friday works.");
    await bPanel.getByRole("button", { name: "Reply" }).click();
    await expect(thread.locator(".pj-reply .pj-text")).toHaveText("Confirmed, Friday works.", { timeout: 15_000 });
    // Raj gets no Edit on someone else's message, and the database refuses.
    await expect(bPanel.locator(".pj-thread").first().locator(".pj-msg").first().getByRole("button", { name: "Edit" })).toHaveCount(0);
    const rajDb = await signedIn(other.email, other.password);
    const firstId = (await admin.from("project_discussion").select("id").is("parent_id", null).eq("project_id", frank.projectId).single()).data!.id;
    const sneaky = await rajDb.from("project_discussion").update({ body: "Changed" }).eq("id", firstId).select("id");
    expect(sneaky.data ?? []).toHaveLength(0);

    // Editing and deleting your own.
    const mine = thread.locator(".pj-msg").first();
    await mine.getByRole("button", { name: "Edit" }).click();
    await mine.getByLabel("Edit message").fill("Shoot moved to Saturday.");
    await mine.getByRole("button", { name: "Save" }).click();
    await expect(mine.locator(".pj-text")).toHaveText("Shoot moved to Saturday.");
    await expect(mine).toContainText("Edited");
    await mine.getByRole("button", { name: "Delete" }).click();
    await mine.getByRole("button", { name: "Delete" }).click();
    await expect(mine.locator(".pj-deleted")).toHaveText("This message was deleted.");
    // The reply keeps its place.
    await expect(thread.locator(".pj-reply .pj-text")).toHaveText("Confirmed, Friday works.");
    // Raj deletes his reply: it goes, and with nothing left, the thread
    // goes too, box and all.
    const rajReply = bPanel.locator(".pj-reply .pj-msg").first();
    await rajReply.getByRole("button", { name: "Delete" }).click();
    await rajReply.getByRole("button", { name: "Delete" }).click();
    await expect(bPanel.locator(".pj-thread")).toHaveCount(0);
    await expect(panel.locator(".pj-thread")).toHaveCount(0, { timeout: 15_000 });
    await expect(panel.getByText("No discussion yet.")).toBeVisible();
  } finally {
    await other.remove();
  }
});

// Pins and the unread count (phase230, direct instruction 21 Dec 2026):
// anyone on the team pins a thread for everyone; the count on the
// Discussion icon is each person's own, from when they last opened it.
test("Discussion: anyone pins a thread for everyone, and each person has their own unread count", async ({
  page,
  browser,
  frank,
}) => {
  test.setTimeout(150_000);
  const other = await teammate(browser, frank.agencyId);
  try {
    // Two threads by the first person, written the way the app does.
    const staff = await signedIn(frank.staffEmail, frank.staffPassword);
    const { data: me } = await staff.auth.getUser();
    for (const body of ["Kick-off notes", "Shoot is on Friday"]) {
      const r = await staff.from("project_discussion").insert({ project_id: frank.projectId, author_id: me.user!.id, body }).select("id");
      expect(r.data).toHaveLength(1);
    }

    // The first person wrote them: nothing unread for them.
    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${APP_URL}/projects/${frank.projectId}`);
    const icon = page.getByRole("button", { name: "Discussion", exact: true });
    await expect(icon).toBeVisible();
    await expect(icon.locator(".pj-unread")).toHaveCount(0);

    // Raj has two, on his own count.
    const b = other.page;
    await b.goto(`${APP_URL}/projects/${frank.projectId}`);
    const bIcon = b.getByRole("button", { name: "Discussion", exact: true });
    await expect(bIcon.locator(".pj-unread")).toHaveText("2");
    // Opening it reads them, and the count goes.
    await bIcon.click();
    const bPanel = b.getByRole("complementary", { name: "Discussion" });
    await expect(bPanel.locator(".pj-thread")).toHaveCount(2);
    await expect(bIcon.locator(".pj-unread")).toHaveCount(0);

    // Raj pins the older thread; it goes to the top, under Pinned.
    const kickoff = bPanel.locator(".pj-thread", { hasText: "Kick-off notes" });
    await kickoff.getByRole("button", { name: "Pin", exact: true }).click();
    const bPinned = bPanel.getByRole("region", { name: "Pinned" });
    await expect(bPinned.locator(".pj-thread")).toHaveCount(1);
    await expect(bPinned).toContainText("Kick-off notes");
    await expect(bPinned).toContainText("Pinned by Raj Second");
    // Closed, and nothing new: still no count. (The panel covers the icons
    // when the project has few buttons beside them; its × closes it.)
    await bPanel.getByRole("button", { name: "Close" }).click();
    await expect(bPanel).toHaveCount(0);

    // The first person sees it pinned too, live.
    await icon.click();
    const panel = page.getByRole("complementary", { name: "Discussion" });
    const pinned = panel.getByRole("region", { name: "Pinned" });
    await expect(pinned).toContainText("Kick-off notes");
    await expect(pinned).toContainText("Pinned by Raj Second");
    await expect(panel.locator(".pj-thread").nth(1)).toContainText("Shoot is on Friday");

    // A message from the first person counts for Raj, live, but not for them.
    await panel.getByLabel("New message").fill("Moved to Saturday");
    await panel.getByRole("button", { name: "Post" }).click();
    await expect(bIcon.locator(".pj-unread")).toHaveText("1", { timeout: 15_000 });
    await panel.getByRole("button", { name: "Close" }).click();
    await expect(icon.locator(".pj-unread")).toHaveCount(0);

    // Either can unpin; a reply can't be pinned, and the database agrees.
    await icon.click();
    await expect(panel.locator(".pj-reply").getByRole("button", { name: "Pin", exact: true })).toHaveCount(0);
    await pinned.getByRole("button", { name: "Unpin" }).click();
    await expect(panel.getByRole("region", { name: "Pinned" })).toHaveCount(0);
    const rajDb = await signedIn(other.email, other.password);
    const anyId = (await admin.from("project_discussion").select("id").eq("project_id", frank.projectId).limit(1).single()).data!.id;
    const sneaky = await rajDb.from("project_discussion").update({ pinned_at: new Date().toISOString() }).eq("id", anyId).select("id");
    expect(sneaky.data ?? []).toHaveLength(0);
  } finally {
    await other.remove();
  }
});

test("a client's people get no menu, and can't read the log or the discussion", async ({ page, frank }) => {
  test.setTimeout(60_000);
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  await staff.from("project_discussion").insert({ project_id: frank.projectId, body: "Team only" });
  await staff.from("projects").update({ description: "Changed" }).eq("id", frank.projectId);
  const client = await signedIn(frank.clientEmail, frank.clientPassword);
  expect((await client.from("project_discussion").select("id")).data ?? []).toHaveLength(0);
  expect((await client.from("project_activity").select("id")).data ?? []).toHaveLength(0);
  const feed = await client.rpc("project_activity_feed", { p_project_id: frank.projectId });
  expect(((feed.data ?? []) as { kind: string }[]).filter((r) => r.kind.startsWith("project_"))).toHaveLength(0);
  expect((await client.rpc("project_team_members", { p_project_id: frank.projectId })).data ?? []).toHaveLength(0);
  // Nor a message of their own.
  const post = await client.from("project_discussion").insert({ project_id: frank.projectId, body: "Hello" }).select("id");
  expect(post.error).not.toBeNull();

  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await expect(page.locator(".h1")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".pjlink")).toHaveCount(0);
});

// A person's role on the project (phase85, direct instruction): set in
// Project Settings → People's Project Role column, shown in brackets after their name in the
// Team column (the Lead column, renamed), nothing when blank. Owners and
// Admins set them; a Client can't.
test("a role set in Project Settings shows after the name in the Team column", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  // This month, so the table shows it, led by the team member.
  await admin.from("creatives").update({ lead_user_id: staffId, scheduled_at: new Date().toISOString() }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const cell = page.locator("tr[data-row] .lead").first();
  // Their role type until one's set here (phase205): the fixture's is Content.
  await expect(cell).toHaveText("E2E Staff(Content)", { timeout: 20_000 });
  await expect(page.locator("th", { hasText: "Team" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const role = page.getByLabel("E2E Staff's project role");
  await expect(role).toHaveAttribute("placeholder", "Content");
  await role.fill("Designer");
  await role.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  await page.keyboard.press("Escape");
  // Closed before it's opened again: it slides out, and a second opened
  // meanwhile would sit beside it.
  await expect(page.getByLabel("E2E Staff's project role")).toHaveCount(0);
  await expect(cell.locator(".lead-role")).toHaveText("(Designer)");
  expect((await admin.from("project_roles").select("role").eq("project_id", frank.projectId)).data).toEqual([{ role: "Designer" }]);

  // Cleared: their role type again.
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("E2E Staff's project role").fill("");
  await page.getByLabel("E2E Staff's project role").press("Enter");
  await page.keyboard.press("Escape");
  await expect(cell.locator(".lead-role")).toHaveText("(Content)");
  expect((await admin.from("project_roles").select("role").eq("project_id", frank.projectId)).data).toEqual([]);

  // A Client can't set one.
  const client = await signedIn(frank.clientEmail, frank.clientPassword);
  const attempt = await client.from("project_roles").insert({ project_id: frank.projectId, user_id: staffId, role: "Boss" }).select("role");
  expect(attempt.error).not.toBeNull();
});

// A post's Team (phase87, direct instruction: several people, not one
// Lead): picked in the post's window, in the order picked, the first kept
// as lead_user_id; the table lists everyone. Only the agency's team can be
// on a post, and the database says so.
test("a post's Team holds several people, picked in its window and listed in the table", async ({ page, browser, frank }) => {
  test.setTimeout(120_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const second = await teammate(browser, frank.agencyId);
  // The post's window, on its Brief: Edit is clicked again until it opens
  // (a click before the page is ready does nothing).
  const openBrief = async () => {
    await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
    await expect(async () => {
      await page.getByRole("button", { name: "Edit", exact: true }).click();
      await page.getByRole("tab", { name: "Brief" }).click({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await expect(page.locator("#nbName")).toBeVisible({ timeout: 15_000 });
  };
  try {
    await admin.from("creatives").update({ scheduled_at: new Date().toISOString() }).eq("id", frank.creativeId);
    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await openBrief();
    const add = page.getByRole("button", { name: "Add someone to this post's team" });
    // Found by searching, then picked (TeamPicker).
    await add.click();
    await page.getByRole("searchbox", { name: "Search the team" }).fill("raj");
    const list = page.getByRole("listbox", { name: "Add someone to this post's team" });
    await expect(list.getByRole("option")).toHaveText(["Raj Second"]);
    await list.getByRole("option", { name: "Raj Second" }).click();
    await add.click();
    await list.getByRole("option", { name: "E2E Staff" }).click();
    await expect(page.locator(".tchip")).toHaveText([/^Raj Second/, /^E2E Staff/]);
    await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
    await expect
      .poll(async () => (await admin.from("creatives").select("team_user_ids, lead_user_id").eq("id", frank.creativeId).single()).data)
      .toEqual({ team_user_ids: [second.id, staffId], lead_user_id: second.id });

    // The table: both, one a line, each with their role type (phase205).
    await page.goto(`${APP_URL}/projects/${frank.projectId}`);
    await expect(page.locator("tr[data-row] .teamcell .lead")).toHaveText(["Raj Second(Content)", "E2E Staff(Content)"], { timeout: 20_000 });

    // Taken off: the next one leads.
    await openBrief();
    await page.getByRole("button", { name: "Take Raj Second off this post" }).click();
    await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
    await expect
      .poll(async () => (await admin.from("creatives").select("team_user_ids, lead_user_id").eq("id", frank.creativeId).single()).data)
      .toEqual({ team_user_ids: [staffId], lead_user_id: staffId });

    // Not the client's people, straight at the database either.
    const clientId = (await admin.from("users").select("id").eq("email", frank.clientEmail).single()).data!.id;
    const staff = await signedIn(frank.staffEmail, frank.staffPassword);
    const refused = await staff.from("creatives").update({ team_user_ids: [staffId, clientId] }).eq("id", frank.creativeId).select("id");
    expect(refused.error?.message).toContain("Only people on the agency's team can be on a post");
  } finally {
    await admin.from("creatives").update({ team_user_ids: [] }).eq("id", frank.creativeId);
    await second.remove();
  }
});

// The project's Discussion and Activity Log icons (direct instruction, 6 Dec
// 2026): no separator before them; each stays lit while its panel is open,
// and a second press closes it; pressing the other switches.
test("Discussion and Activity Log stay lit while open and close on a second press", async ({ page, frank }) => {
  // The panel sits flush under the top bar (decided directly, 6 Dec 2026),
  // 460px from the right: a planner with Concept Generator, Share and New
  // beside the icons (as No Fluff's) leaves them clear of it; with fewer
  // buttons it covers them, and its × closes it.
  await admin.from("agencies").update({ plan: "agency" }).eq("id", frank.agencyId);
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const log = page.getByRole("button", { name: "Activity Log", exact: true });
  const talk = page.getByRole("button", { name: "Discussion", exact: true });
  await expect(log).toBeVisible({ timeout: 20_000 });
  // So the icons sit left of the panel's 460px.
  await expect(page.getByRole("link", { name: "Concept Generator" })).toBeVisible();
  const box = (await page.getByRole("button", { name: "Activity Log", exact: true }).boundingBox())!;
  expect(box.x + box.width / 2).toBeLessThan(1440 - 460);
  // Nothing between the presence and the project's icons.
  expect(await page.locator(".hdr-acts .pjlink").first().evaluate((e) => e.previousElementSibling?.classList.contains("toolsep") ?? false)).toBe(false);

  await log.click();
  await page.mouse.move(400, 700);
  await expect(page.getByRole("complementary", { name: "Activity log" })).toBeVisible();
  await expect(log).toHaveAttribute("aria-expanded", "true");
  await expect.poll(() => log.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(255, 255, 255)");
  await log.click();
  await expect(page.getByRole("complementary", { name: "Activity log" })).toHaveCount(0);
  await expect(log).toHaveAttribute("aria-expanded", "false");

  await talk.click();
  await expect(page.getByRole("complementary", { name: "Discussion" })).toBeVisible();
  await expect(talk).toHaveAttribute("aria-expanded", "true");
  // The other switches to it.
  await log.click();
  await expect(page.getByRole("complementary", { name: "Activity log" })).toBeVisible();
  await expect(talk).toHaveAttribute("aria-expanded", "false");
  await log.click();
  await expect(page.getByRole("complementary", { name: "Activity log" })).toHaveCount(0);
});
