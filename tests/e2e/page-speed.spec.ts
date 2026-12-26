import type { Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Pages that open almost at once (direct instruction, 26 Dec 2026): a page
// loaded afresh comes with its data, one opened before is still there, and
// neither shows what has since changed.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// The tables the browser itself reads, and any fault in the page.
function watch(page: Page) {
  const read: string[] = [];
  const faults: string[] = [];
  page.on("request", (r) => {
    const table = r.method() === "GET" && r.url().match(/\/rest\/v1\/([a-z_]+)\?select=([^&]*)/);
    if (table) read.push(`${table[1]} ${new URL(r.url()).search}`);
  });
  page.on("pageerror", (e) => faults.push(e.message));
  return { read, faults };
}

test("a page loaded afresh comes with its data, for the team and for a client", async ({ page, browser, frank }) => {
  test.setTimeout(120_000);
  const { data: client } = await admin.from("clients").select("name").eq("id", frank.clientId).single();
  const { data: project } = await admin.from("projects").select("name").eq("id", frank.projectId).single();
  const check = async (p: Page) => {
    const seen = watch(p);
    for (const [path, text] of [
      ["/dashboard", client!.name],
      [`/clients/${frank.clientId}`, project!.name],
      [`/projects/${frank.projectId}`, project!.name],
    ]) {
      seen.read.length = 0;
      await p.goto(`${APP_URL}${path}`);
      await expect(p.locator(".view").getByText(text).first()).toBeVisible({ timeout: 20_000 });
      // The table's own reads follow the posts, so they've started by now.
      await p.waitForTimeout(500);
      // None of what the page opens with was asked for again: who this is,
      // the clients, the project or its posts.
      const own = seen.read.filter((r) => /^(memberships \?select=agency_id|agency_settings|clients \?select=id%2C\+?name%2C\+?industry.*order=name|custom_columns|project_folders)/.test(r) || (r.startsWith("creatives ") && r.includes(`project_id=eq.${frank.projectId}`)));
      expect(own, path).toEqual([]);
    }
    expect(seen.faults).toEqual([]);
  };
  await frank.loginAsStaff(page);
  await check(page);
  const context = await browser.newContext();
  const theirs = await context.newPage();
  await frank.loginAsClient(theirs);
  await check(theirs);
  await context.close();
});

test("going back to a page shows it at once, with what changed meanwhile", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const { data: project } = await admin.from("projects").select("name").eq("id", frank.projectId).single();
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  const row = page.locator(".view").getByRole("link", { name: new RegExp(project!.name) }).first();
  await row.click();
  const title = page.locator(".view h1");
  await expect(title).toContainText(project!.name, { timeout: 20_000 });
  await page.goBack();
  await expect(row).toBeVisible();
  await page.goForward();
  await expect(title).toContainText(project!.name);
  // Older than the 30 seconds: shown, then read again behind it.
  await page.goBack();
  await expect(row).toBeVisible();
  await admin.from("projects").update({ name: "Renamed Elsewhere" }).eq("id", frank.projectId);
  await page.waitForTimeout(31_000);
  await page.goForward();
  await expect(title).toContainText("Renamed Elsewhere", { timeout: 10_000 });
});
