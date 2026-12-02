import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// The Clients and projects tables (direct instruction, 2 Dec 2026): Status
// gone from both; Client Users on the Clients table, full names; your
// unread mentions counted on each client, the count bringing them back at
// the bottom right; and each project's Missed Deadlines, red when any.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test.use({ viewport: { width: 1440, height: 900 } });

test("the Clients table lists Client Users, and a client's mention count brings its mentions back", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  for (const words of ["First mention", "Second mention"]) {
    const commentId = await frank.insertCommentAsStaff(words, "public");
    await admin.from("notifications").insert({ agency_id: frank.agencyId, user_id: staffId, kind: "comment_mention", creative_id: frank.creativeId, comment_id: commentId });
  }

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/dashboard`);
  const head = page.locator(".clients .crow.head");
  await expect(head).toContainText("Client Users", { timeout: 20_000 });
  await expect(head).not.toContainText("Status");
  const row = page.locator(".clients .crow:not(.head)", { hasText: "E2E Test Client" });
  await expect(row.locator(".cusers")).toHaveText("E2E Client User");

  // Put away, then brought back by the count.
  const pop = page.locator(".mentionpop");
  await expect(pop).toContainText("1 of 2");
  await pop.getByRole("button", { name: "Dismiss All" }).click();
  await expect(pop).toHaveCount(0);
  const count = row.getByRole("button", { name: "2 unread mentions, show them" });
  await expect(count).toHaveText("2");
  await count.click();
  await expect(pop).toContainText("1 of 2");
  // It didn't open the client.
  await expect(page).toHaveURL(`${APP_URL}/dashboard`);

  // Read: no longer counted.
  await admin.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", staffId);
  await page.reload();
  await expect(row.locator(".cusers")).toHaveText("E2E Client User", { timeout: 20_000 });
  await expect(row.locator(".cmentions")).toHaveCount(0);
});

test("a client doesn't see Client Users", async ({ page, frank }) => {
  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/dashboard`);
  await expect(page.locator(".clients .crow.head")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".cusers")).toHaveCount(0);
});

test("a project's Missed Deadlines counts the posts whose date has passed and aren't live, in red", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const day = 86_400_000;
  // Missed: its date passed, still in production.
  await admin.from("creatives").update({ scheduled_at: new Date(Date.now() - 2 * day).toISOString(), stage: 2 }).eq("id", frank.creativeId);
  // Not missed: date ahead; and live on its date.
  const ahead = await frank.createCreativeAtStage(2, "Ahead");
  await admin.from("creatives").update({ scheduled_at: new Date(Date.now() + 2 * day).toISOString() }).eq("id", ahead);
  const live = await frank.createCreativeAtStage(5, "Approved");
  await admin.from("creatives").update({ scheduled_at: new Date(Date.now() - 2 * day).toISOString() }).eq("id", live);

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  const head = page.locator(".clients .crow.head");
  await expect(head).toContainText("Missed Deadlines", { timeout: 20_000 });
  await expect(head).not.toContainText("Status");
  await expect(head).not.toContainText("Client Users");
  const missed = page.locator(".clients .crow:not(.head)").first().locator(".missed");
  await expect(missed).toHaveText("1");
  await expect(missed).toHaveCSS("color", "rgb(255, 0, 0)");
});
