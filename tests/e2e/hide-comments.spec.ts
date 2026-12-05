import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Hiding the comments (decided directly, 5 Dec 2026): on a computer, the
// header's button folds them into a slim tab with the open count, which
// brings them back, as does C (but not while typing); remembered in this
// browser. The same on the review link.
test("the comments fold into a tab with the open count, stay hidden, and come back by the tab or C", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  await frank.insertCommentAsStaff("First comment.", "public");
  await frank.insertCommentAsStaff("Second comment.", "public");
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(page.getByText("Second comment.")).toBeVisible({ timeout: 20_000 });

  // Half a comment written, then hidden: the post takes the room.
  await page.getByPlaceholder("Add a comment…").fill("Half written");
  const before = (await page.locator(".review .stage").boundingBox())?.width ?? 0;
  await page.getByRole("button", { name: "Hide comments" }).click();
  const tab = page.getByRole("button", { name: "Show comments, 2 open" });
  await expect(tab).toContainText("2");
  await expect(page.getByText("Second comment.")).toBeHidden();
  await expect.poll(async () => (await page.locator(".review .stage").boundingBox())?.width ?? 0).toBeGreaterThan(before + 200);

  // Remembered on reload; C brings them back, with what was written.
  await page.reload();
  await expect(page.getByRole("button", { name: "Show comments, 2 open" })).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press("c");
  await expect(page.getByText("Second comment.")).toBeVisible();
  // Typing a c in the box doesn't hide them.
  await page.getByPlaceholder("Add a comment…").fill("");
  await page.getByPlaceholder("Add a comment…").pressSequentially("cc");
  await expect(page.getByText("Second comment.")).toBeVisible();
  await page.getByPlaceholder("Add a comment…").fill("Half written");
  await page.getByRole("button", { name: "Hide comments" }).click();
  // Fullscreen opens with them hidden whatever the page's choice (direct
  // instruction, 5 Dec 2026); shown there, the page keeps its own.
  await page.getByRole("button", { name: "See the phone full size" }).click();
  await expect(page.getByRole("dialog", { name: "The post full size" })).toBeVisible();
  await expect(page.locator("aside.cmts")).toBeHidden();
  await page.getByRole("button", { name: "Show comments, 2 open" }).click();
  await expect(page.locator("aside.cmts")).toBeVisible();
  // Closed, the page still has them hidden, as it was left.
  await page.getByRole("button", { name: "Close the full-size view" }).click();
  await expect(page.locator("aside.cmts")).toBeHidden();
  await page.getByRole("button", { name: "Show comments, 2 open" }).click();
  await expect(page.getByPlaceholder("Add a comment…")).toHaveValue("Half written");
  // Shown on the page, Fullscreen still opens with them hidden.
  await page.getByRole("button", { name: "See the phone full size" }).click();
  await expect(page.locator("aside.cmts")).toBeHidden();
  // C shows them there too.
  await page.keyboard.press("c");
  await expect(page.locator("aside.cmts")).toBeVisible();
  await page.getByRole("button", { name: "Close the full-size view" }).click();
  await expect(page.locator("aside.cmts")).toBeVisible();

  // The review link, as a visitor.
  await frank.createClientContact("Casey Client", "casey@example.com");
  const token = await frank.createSharedLink();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const guest = await ctx.newPage();
    await guest.goto(`${APP_URL}/review/${token}`);
    await expect(guest.getByText("Second comment.")).toBeVisible({ timeout: 20_000 });
    await guest.getByRole("button", { name: "Hide comments" }).click();
    await expect(guest.getByText("Second comment.")).toBeHidden();
    await guest.getByRole("button", { name: "Show comments, 2 open" }).click();
    await expect(guest.getByText("Second comment.")).toBeVisible();
  } finally {
    await ctx.close();
  }
});

// Folded away, the count's ring glows while an open comment mentions the
// person looking (direct instruction, 5 Dec 2026), and stops once it's
// resolved.
test("the tab's count glows while an open comment mentions you", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await frank.insertCommentAsStaff("A comment for nobody.", "public");
  const { data: me } = await admin.from("users").select("id").eq("email", frank.staffEmail).single();

  // A teammate (an Admin, so on the project's team) mentions them, through
  // their own session: the database keeps mentions to the author's.
  const email = "e2e-glow-" + Date.now() + "-" + Math.round(Math.random() * 1e6) + "@example.invalid";
  const password = "E2e-Glow-Test-1234!";
  const { data: u } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const mateId = u.user!.id;
  await admin.from("users").insert({ id: mateId, email, name: "Glow Mate" });
  const { data: m } = await admin
    .from("memberships")
    .insert({ agency_id: frank.agencyId, user_id: mateId, role: "admin", accepted_at: new Date().toISOString() })
    .select("id")
    .single();
  const mate = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await mate.auth.signInWithPassword({ email, password });
  const { data: named, error } = await mate
    .from("comments")
    .insert({ creative_id: frank.creativeId, author_id: mateId, body: "A comment naming you.", visibility: "public", mentions: [me!.id] })
    .select("id, mentions")
    .single();
  expect(error).toBeNull();
  expect(named!.mentions).toEqual([me!.id]);
  try {

  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(page.locator(".cmts .cmt", { hasText: "A comment naming you." })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Hide comments" }).click();
  const tab = page.getByRole("button", { name: "Show comments, 2 open, you're mentioned" });
  await expect(tab).toBeVisible();
  await expect(tab.locator(".cmts-rail-n")).toHaveCSS("animation-name", "cmts-mention");

  // Resolved, no glow.
  await admin.from("comments").update({ resolved_at: new Date().toISOString() }).eq("id", named!.id);
  await page.reload();
  const plain = page.getByRole("button", { name: "Show comments, 1 open" });
  await expect(plain).toBeVisible({ timeout: 20_000 });
  await expect(plain.locator(".cmts-rail-n")).not.toHaveClass(/mentioned/);
  } finally {
    await admin.from("comments").delete().eq("id", named!.id);
    await admin.from("notifications").delete().eq("user_id", me!.id);
    await admin.from("memberships").delete().eq("id", m!.id);
    await admin.from("users").delete().eq("id", mateId);
    await admin.auth.admin.deleteUser(mateId);
  }
});
