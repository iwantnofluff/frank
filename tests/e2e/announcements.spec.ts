import { createClient } from "@supabase/supabase-js";
import type { Browser } from "@playwright/test";
import { test, expect, APP_URL, TOUR_SEEN } from "./fixtures";

// Announcements (phase218, decided directly 13 Dec 2026): an Owner sends
// one from Settings → General → Announcements, to the team or to everyone.
// Each person it's for gets a pop-up (live, or on their next visit) and a
// bell notification; closing it marks it read. Only Owners can send, in
// the page and in the database; a client's people see only those to
// everyone. Seeded and checked through real sessions.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

async function teammate(browser: Browser, agencyId: string) {
  const email = "e2e-announce-" + Date.now() + "-" + Math.round(Math.random() * 1e6) + "@example.invalid";
  const password = "E2e-Second-Test-1234!";
  const { data: u } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const id = u.user!.id;
  await admin.from("users").insert({ tour_seen_at: TOUR_SEEN, team_role: "content", id, email, name: "Mira Teammate" });
  const { data: m } = await admin
    .from("memberships")
    .insert({ agency_id: agencyId, user_id: id, role: "user", accepted_at: new Date().toISOString() })
    .select("id")
    .single();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  return {
    id,
    page,
    async signIn() {
      await page.goto(APP_URL + "/login");
      await page.fill('input[type="email"]', email);
      await page.fill('input[type="password"]', password);
      await page.click('button[type="submit"]');
      await page.waitForURL(/\/(home|dashboard)$/);
    },
    async remove() {
      await ctx.close();
      await admin.from("notifications").delete().eq("user_id", id);
      await admin.from("memberships").delete().eq("id", m!.id);
      await admin.from("users").delete().eq("id", id);
      await admin.auth.admin.deleteUser(id);
    },
  };
}

test("an Owner's announcement pops up for its audience, and only an Owner can send one", async ({ page, browser, frank }) => {
  test.setTimeout(180_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const clientUserId = (await admin.from("users").select("id").eq("email", frank.clientEmail).single()).data!.id;
  const setRole = (role: string) => admin.from("memberships").update({ role }).eq("user_id", staffId).eq("agency_id", frank.agencyId);
  const mira = await teammate(browser, frank.agencyId);
  try {
    // Mira has Frank open before it's sent.
    await mira.signIn();

    // An Admin: told only Owners can, and refused by the database.
    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${APP_URL}/settings/general/announcements`);
    await expect(page.getByText("Only Owners can send announcements.")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByLabel("Title")).toHaveCount(0);
    const staff = anon();
    await staff.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
    const refused = await staff.from("announcements").insert({ agency_id: frank.agencyId, title: "Sneaky", body: "Not an Owner", audience: "team", created_by: staffId }).select("id");
    expect(refused.error).not.toBeNull();

    // An Owner sends one to the team.
    await setRole("owner");
    await page.reload();
    await page.getByLabel("Title").fill("Office closed Friday");
    await page.getByLabel("Message").fill("We're off on Friday for the team day.\nBack Monday.");
    await page.getByRole("button", { name: "Send Announcement" }).click();
    const confirm = page.getByRole("dialog", { name: "Send This Announcement?" });
    await expect(confirm).toContainText("goes to your team now");
    await confirm.getByRole("button", { name: "Send", exact: true }).click();
    await expect(page.getByText("Sent.", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Sent announcements")).toContainText("Office closed Friday");
    const { data: sent } = await admin.from("announcements").select("id, audience, created_by").eq("agency_id", frank.agencyId);
    expect(sent).toEqual([{ id: sent![0].id, audience: "team", created_by: staffId }]);
    const notified = async (id: string) =>
      (await admin.from("notifications").select("user_id").eq("announcement_id", id)).data!.map((n) => n.user_id).sort();
    // Mira, not the sender, not the client.
    expect(await notified(sent![0].id)).toEqual([mira.id]);

    // Mira's pop-up, live, its words as written; closing it marks it read.
    const pop = mira.page.getByRole("dialog", { name: "Office closed Friday" });
    await expect(pop).toBeVisible({ timeout: 20_000 });
    await expect(pop.locator(".announce-msg")).toHaveText("We're off on Friday for the team day.\nBack Monday.");
    await expect(pop).toContainText("From E2E Staff");
    await pop.getByRole("button", { name: "Got It" }).click();
    await expect(pop).toHaveCount(0);
    await expect
      .poll(async () => (await admin.from("notifications").select("read_at").eq("user_id", mira.id).eq("kind", "announcement").single()).data!.read_at)
      .not.toBeNull();
    // Not again on another page; in the bell, where it opens again.
    await mira.page.goto(`${APP_URL}/dashboard`);
    await mira.page.waitForTimeout(1500);
    await expect(mira.page.getByRole("dialog", { name: "Office closed Friday" })).toHaveCount(0);
    await mira.page.getByRole("button", { name: /Notifications/ }).click();
    await mira.page.locator(".nrow", { hasText: "announced Office closed Friday" }).click();
    await expect(mira.page.getByRole("dialog", { name: "Office closed Friday" })).toBeVisible();

    // A client's people can't read a team one.
    const client = anon();
    await client.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
    expect((await client.from("announcements").select("id")).data ?? []).toEqual([]);

    // One to everyone reaches the client too, on their next visit.
    await page.getByLabel("Title").fill("New review links");
    await page.getByLabel("Message").fill("Review links now open on the newest version.");
    await page.getByLabel("Send To").selectOption("everyone");
    await page.getByRole("button", { name: "Send Announcement" }).click();
    await page.getByRole("dialog", { name: "Send This Announcement?" }).getByRole("button", { name: "Send", exact: true }).click();
    await expect(page.getByLabel("Sent announcements")).toContainText("New review links");
    const everyone = (await admin.from("announcements").select("id").eq("title", "New review links").single()).data!.id;
    expect(await notified(everyone)).toEqual([mira.id, clientUserId].sort());
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const c = await ctx.newPage();
    await frank.loginAsClient(c);
    await expect(c.getByRole("dialog", { name: "New review links" })).toBeVisible({ timeout: 20_000 });
    await ctx.close();
  } finally {
    await setRole("admin");
    await mira.remove();
  }
});
