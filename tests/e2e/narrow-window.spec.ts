import { createClient } from "@supabase/supabase-js";
import { test, expect } from "./fixtures";

// A narrower window (direct instruction, 2 Dec 2026: a laptop with a side
// panel open, about 1,100px): nothing wraps. Below 1,250px the project's
// title and the breadcrumbs stay on one line, cut short; Concept Generator
// and + New are their icons; Week, Publish Date and Day are one compact
// frozen column; Status, Platform and Active/Archived are one Filters
// button. Wider, all as before.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("on a narrower window the table and its header stay on one line", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("projects").update({ name: "Social Media Content Planner for the Whole Year" }).eq("id", frank.projectId);
  await admin.from("creatives").update({ scheduled_at: new Date(Date.now() + 86_400_000).toISOString() }).eq("id", frank.creativeId);
  await page.setViewportSize({ width: 1100, height: 800 });
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  const date = page.locator(".tbl td.skfirst").first();
  await expect(date).toBeVisible({ timeout: 20_000 });

  // One line each: the title, the breadcrumbs.
  const lineHeight = async (sel: string) => Math.round((await page.locator(sel).first().boundingBox())!.height);
  expect(await lineHeight(".projhead-t .h1")).toBeLessThan(45);
  expect(await lineHeight(".topbar .crumb")).toBeLessThan(30);
  // The three date columns as one, the day and week under the date.
  await expect(page.locator(".tbl td.sk1")).toHaveCount(0);
  await expect(page.locator(".tbl td.sk3")).toHaveCount(0);
  await expect(date.locator(".tdatesub")).toHaveText(/^\w{3} · W\d+$/);
  // + New is its "+", still named.
  const shown = () => page.getByRole("button", { name: "New Post", exact: true }).evaluate((e) => (e as HTMLElement).innerText.trim());
  expect(await shown()).toBe("+");
  // The filters in one button.
  await expect(page.getByRole("button", { name: "Status", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: /^Filters/ }).click();
  const menu = page.getByRole("dialog", { name: "Filters" });
  await expect(menu.getByRole("button", { name: "Status", exact: true })).toBeVisible();
  await expect(menu.getByLabel("Platform")).toBeVisible();
  await menu.getByRole("button", { name: "Archived" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Filters, some on" })).toBeVisible();

  // Wider: as before (the filters themselves from 1,600px, where the
  // toolbar has room for them and Save as New View, phase187).
  await page.setViewportSize({ width: 1680, height: 800 });
  await page.goto(`/projects/${frank.projectId}`);
  await expect(page.locator(".tbl td.sk1").first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: /^Filters/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Status", exact: true })).toBeVisible();
  expect(await shown()).toBe("+ New");
});
