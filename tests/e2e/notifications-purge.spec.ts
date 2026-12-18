import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// The bell in Unread and Read (direct instruction), and read notifications
// leaving after the workspace's keep time (phase90): set in Settings →
// General → Notifications, removed by the daily run. Its All / Unread /
// Read counts and deleting read ones (phase91); the filter by person and
// client went on 5 Dec 2026 (decided directly). All and Mentions only, each
// counting what's unread (decided directly, 6 Dec 2026).

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("the bell splits Unread and Read, and read ones go after the workspace's keep time", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const older = await frank.createCreativeAtStage(5, "Read long ago");
  const recent = await frank.createCreativeAtStage(5, "Read lately");
  const day = 86_400_000;
  const { error } = await admin.from("notifications").insert([
    { agency_id: frank.agencyId, user_id: staffId, kind: "artwork_removal", creative_id: frank.creativeId, created_at: new Date(Date.now() - 100 * day).toISOString(), read_at: null },
    { agency_id: frank.agencyId, user_id: staffId, kind: "artwork_removal", creative_id: older, created_at: new Date(Date.now() - 50 * day).toISOString(), read_at: new Date(Date.now() - 40 * day).toISOString() },
    { agency_id: frank.agencyId, user_id: staffId, kind: "artwork_removal", creative_id: recent, created_at: new Date(Date.now() - 20 * day).toISOString(), read_at: new Date(Date.now() - 10 * day).toISOString() },
  ]);
  if (error) throw new Error(error.message);

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/dashboard`);
  await page.getByRole("button", { name: /Notifications/ }).click();
  const panel = page.getByRole("dialog", { name: "Notifications" });
  await expect(panel.locator(".notif-sec")).toHaveText(["Unread", /^Read/]);
  await expect(panel.locator(".notif-tabs .tray button")).toHaveText(["All (1)", "Mentions (0)"]);
  await expect(panel.locator(".nrow.unread")).toHaveCount(1);
  await expect(panel.locator(".nrow:not(.unread)")).toHaveCount(2);

  // An Admin sets 30 days.
  // Notifications is now a section of Preferences; its old address lands there.
  await page.goto(`${APP_URL}/settings/general/notifications`);
  await page.waitForURL(`${APP_URL}/settings/general/preferences`);
  await expect(page.getByLabel("Keep read notifications for")).toHaveValue("90");
  await page.getByLabel("Keep read notifications for").selectOption("30");
  await expect
    .poll(async () => (await admin.from("agency_settings").select("notification_keep_days").eq("agency_id", frank.agencyId).maybeSingle()).data?.notification_keep_days)
    .toBe(30);

  // The daily run: the one read 40 days ago goes; the one read 10 days ago,
  // and the unread one however old, stay.
  const { error: purgeError } = await admin.rpc("purge_read_notifications");
  expect(purgeError).toBeNull();
  const { data: left } = await admin.from("notifications").select("creative_id").eq("user_id", staffId);
  expect((left ?? []).map((n) => n.creative_id).sort()).toEqual([frank.creativeId, recent].sort());

  // Nobody signed in can run it.
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { error: denied } = await anon.rpc("purge_read_notifications");
  expect(denied).not.toBeNull();
});

test("the bell counts, and deletes selected read ones", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const a = await frank.createCreativeAtStage(5, "Asha's post");
  const b = await frank.createCreativeAtStage(5, "Ben's post");
  const c = await frank.createCreativeAtStage(5, "Cara's post");
  await admin.from("creatives").update({ approved_by_name: "Asha Client" }).eq("id", a);
  await admin.from("creatives").update({ approved_by_name: "Ben Client" }).eq("id", b);
  await admin.from("creatives").update({ approved_by_name: "Asha Client" }).eq("id", c);
  const now = new Date().toISOString();
  const { error } = await admin.from("notifications").insert([
    { agency_id: frank.agencyId, user_id: staffId, kind: "artwork_removal", creative_id: frank.creativeId, created_at: now, read_at: null },
    { agency_id: frank.agencyId, user_id: staffId, kind: "client_approval", creative_id: a, created_at: now, read_at: now },
    { agency_id: frank.agencyId, user_id: staffId, kind: "client_approval", creative_id: b, created_at: now, read_at: now },
    { agency_id: frank.agencyId, user_id: staffId, kind: "client_approval", creative_id: c, created_at: now, read_at: now },
  ]);
  if (error) throw new Error(error.message);
  // Another client's, for the filter.
  const { data: other } = await admin.from("clients").insert({ agency_id: frank.agencyId, name: "Other Client" }).select("id").single();
  const { data: op } = await admin.from("projects").insert({ client_id: other!.id, name: "Other Planner", delivery: "scheduled" }).select("id").single();
  const { data: oc } = await admin.from("creatives").insert({ project_id: op!.id, name: "Other Client's post", format: "ig_feed", stage: 5, created_by: staffId, approved_by_name: "Olu Client" }).select("id").single();
  await admin.from("notifications").insert({ agency_id: frank.agencyId, user_id: staffId, kind: "client_approval", creative_id: oc!.id, created_at: now, read_at: now });

  // A mention of them, unread (decided directly, 5 Dec 2026: Mentions).
  const mentionComment = await frank.insertCommentAsStaff("A note for you.", "public");
  await admin.from("notifications").insert({ agency_id: frank.agencyId, user_id: staffId, kind: "comment_mention", creative_id: frank.creativeId, comment_id: mentionComment, created_at: now, read_at: null });

  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/dashboard`);
  await page.getByRole("button", { name: /Notifications/ }).click();
  const panel = page.getByRole("dialog", { name: "Notifications" });
  const chips = panel.locator(".notif-tabs .tray button");
  // All and Mentions (decided directly, 6 Dec 2026), each counting what's
  // unread; the list Unread then Read.
  await expect(chips).toHaveText(["All (2)", "Mentions (1)"]);
  await expect(panel.getByRole("button", { name: "Mentions, 1 unread" })).toBeVisible();
  await expect(panel.locator(".notif-sec")).toHaveText(["Unread", /^Read/]);
  await expect(panel.locator(".nrow.unread")).toHaveCount(2);
  await expect(panel.locator(".nrow:not(.unread)")).toHaveCount(4);
  // Mentions: just the mention, read or not.
  await panel.getByRole("button", { name: "Mentions, 1 unread" }).click();
  await expect(panel.locator(".nrow")).toHaveCount(1);
  await expect(panel.locator(".nrow.unread")).toContainText("mentioned you");
  await panel.getByRole("button", { name: "All, 2 unread" }).click();

  // On a computer (decided directly, 5 Dec 2026): its title, Mark All Read
  // on the pills' row, then a filter by client; no settings button.
  await expect(panel.locator(".notif-h")).toHaveText("Notifications");
  await expect(panel.getByRole("button", { name: "Notification settings" })).toHaveCount(0);
  const row = panel.locator(".notif-tabs");
  await expect(row.locator("button").last()).toHaveAttribute("aria-label", "Filter by client");
  await expect(row.getByRole("button", { name: "Mark All Read" })).toBeVisible();
  await row.getByRole("button", { name: "Filter by client" }).click();
  await expect(panel.locator(".notif-fopt")).toHaveText(["E2E Test Client", "Other Client"]);
  await panel.getByLabel("Other Client", { exact: true }).check();
  await expect(chips).toHaveText(["All (0)", "Mentions (0)"]);
  await expect(panel.locator(".nrow")).toHaveCount(1);
  await panel.getByRole("button", { name: "Clear" }).click();
  await expect(panel.locator(".nrow")).toHaveCount(6);
  await row.getByRole("button", { name: "Filter by client" }).click();

  // No tick boxes until Select on the Read heading.
  await expect(panel.locator(".nrow-sel")).toHaveCount(0);
  await expect(panel.getByLabel("Select all read")).toHaveCount(0);
  await panel.locator(".notif-readh").getByRole("button", { name: "Select" }).click();
  await expect(panel.locator(".nrow-sel")).toHaveCount(4);
  // One selected and deleted, then the rest with select all.
  await panel.getByLabel("Select Other Client's post").check();
  await panel.getByRole("button", { name: "Delete (1)" }).click();
  await expect(panel.locator(".nrow:not(.unread)")).toHaveCount(3);
  await panel.getByLabel("Select Ben's post").check();
  await panel.getByRole("button", { name: "Delete (1)" }).click();
  await expect(panel.locator(".nrow:not(.unread)")).toHaveCount(2);
  await panel.getByLabel("Select all read").check();
  await panel.getByRole("button", { name: "Delete (2)" }).click();
  await expect(panel.locator(".nrow:not(.unread)")).toHaveCount(0);
  await expect(panel.locator(".notif-readh")).toHaveCount(0);
  await expect(chips).toHaveText(["All (2)", "Mentions (1)"]);
  const { data: left } = await admin.from("notifications").select("creative_id").eq("user_id", staffId);
  expect((left ?? []).map((n) => n.creative_id)).toEqual([frank.creativeId, frank.creativeId]);

  // In the database: an unread one can't be deleted, even your own.
  const me = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  await me.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data: gone } = await me.from("notifications").delete().eq("creative_id", frank.creativeId).select("id");
  expect(gone ?? []).toHaveLength(0);
});

test("Preferences sets how far back a review link lists Approved posts (phase92)", async ({ page, frank }) => {
  // Direct instruction: 7, 14, 21 or 28 days, or Always; 14 by default.
  const approvedAgo = async (name: string, days: number) => {
    const id = await frank.createCreativeAtStage(5, name);
    const { error } = await admin.from("creatives").update({ approved_at: new Date(Date.now() - days * 86_400_000).toISOString() }).eq("id", id);
    if (error) throw error;
  };
  await approvedAgo("Approved 10 Days Ago", 10);
  await approvedAgo("Approved 20 Days Ago", 20);
  const token = await frank.createSharedLink();

  await page.setViewportSize({ width: 1440, height: 900 });
  const listed = async () => {
    await page.goto(`${APP_URL}/review/${token}`);
    const approved = page.locator(".dk-sec", { hasText: "Approved" });
    await expect(approved.locator(".dk-item").first()).toBeVisible();
    return approved;
  };
  // The default, with no settings saved: 14 days.
  let approved = await listed();
  await expect(approved.locator(".dk-item b")).toHaveText(["Approved 10 Days Ago"]);
  await expect(approved.locator(".dk-sec-note")).toContainText("Last 14 days");

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/general/preferences`);
  const pick = page.getByLabel("List Approved posts for");
  await expect(pick).toHaveValue("14");
  await pick.selectOption("always");
  await expect
    .poll(async () => (await admin.from("agency_settings").select("review_approved_days").eq("agency_id", frank.agencyId).maybeSingle()).data)
    .toEqual({ review_approved_days: null });
  approved = await listed();
  await expect(approved.locator(".dk-item b")).toHaveText(["Approved 10 Days Ago", "Approved 20 Days Ago"]);
  await expect(approved.locator(".dk-sec-note")).not.toContainText("Last");

  await page.goto(`${APP_URL}/settings/general/preferences`);
  await pick.selectOption("7");
  await expect
    .poll(async () => (await admin.from("agency_settings").select("review_approved_days").eq("agency_id", frank.agencyId).maybeSingle()).data?.review_approved_days)
    .toBe(7);
  approved = page.locator(".dk-sec", { hasText: "Approved" });
  await page.goto(`${APP_URL}/review/${token}`);
  await expect(page.locator(".dk-item").first()).toBeVisible();
  await expect(approved).toHaveCount(0);
});

