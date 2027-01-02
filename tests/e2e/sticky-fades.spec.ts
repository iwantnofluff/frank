import { createClient } from "@supabase/supabase-js";
import type { Locator } from "@playwright/test";
import { test, expect, APP_URL, PHONE_VIEWPORT, type Frank } from "./fixtures";

// What scrolls behind something that stays put fades out under it (direct
// instruction, 2 Jan 2027), and the Dashboard's numbers stay as its lists
// scroll.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function manyPosts(frank: Frank, stage = 4) {
  const ids = await Promise.all(Array.from({ length: 12 }, (_, i) => frank.createCreativeAtStage(stage, `Tall ${i + 1}`)));
  // This month whatever the day, and later today or after it.
  const now = new Date();
  await Promise.all(ids.map((id, i) => admin.from("creatives").update({ status_id: null, scheduled_at: new Date(now.getTime() + (i + 1) * 60_000).toISOString() }).eq("id", id)));
  return ids;
}
const top = async (l: Locator) => Math.round((await l.boundingBox())!.y);
const fade = (l: Locator, part: "::before" | "::after") =>
  l.evaluate((el, p) => {
    const s = getComputedStyle(el, p);
    return s.content === "none" ? 0 : parseFloat(s.height);
  }, part);

test("the Dashboard's title and numbers stay as its lists scroll and fade under them", async ({ page, frank }) => {
  await manyPosts(frank);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1300, height: 640 });
  await page.goto(`${APP_URL}/home`);
  await page.getByRole("button", { name: "Everyone’s", exact: true }).or(page.getByRole("button", { name: "Everyone's", exact: true })).click({ timeout: 20_000 });
  await expect(page.locator(".home-list").first()).toBeVisible({ timeout: 20_000 });
  const area = page.locator(".home-scroll");
  const places = async () => [await top(page.locator(".home-top")), await top(page.locator(".home-stats"))];
  const was = await places();
  expect(await fade(area, "::before")).toBe(0);
  await area.hover();
  await page.mouse.wheel(0, 300);
  await expect.poll(() => area.evaluate((e) => e.scrollTop)).toBeGreaterThan(200);
  expect(await fade(area, "::before")).toBe(28);
  expect(await places()).toEqual(was);
  // Its last block can be reached, and a number still brings its own to view,
  // clear of the fade.
  await page.mouse.wheel(0, 9000);
  await expect(page.locator(".home-scroll .home-block").last()).toBeInViewport();
  await page.locator(".home-stats .stat", { hasText: "Due Soon" }).click();
  const posts = page.locator(".home-block", { has: page.getByRole("group", { name: "Which posts" }) });
  await expect(posts.locator(".home-block-h")).toBeInViewport({ ratio: 1 });
  await expect.poll(async () => (await top(posts)) - (await top(area))).toBeGreaterThanOrEqual(28);
  // Back at the top there's no fade.
  await area.evaluate((e) => e.scrollTo(0, 0));
  await expect.poll(() => fade(area, "::before")).toBe(0);

  // To the window's edges, in a very wide one too.
  await page.setViewportSize({ width: 1800, height: 800 });
  const edges = (l: Locator) => l.evaluate((e) => { const b = e.getBoundingClientRect(); return [b.left, b.right, b.bottom].map(Math.round); });
  expect(await edges(area)).toEqual(await edges(page.locator(".view.on")));
  await page.setViewportSize({ width: 1300, height: 640 });

  // A phone scrolls all of it, the numbers too.
  await page.setViewportSize(PHONE_VIEWPORT);
  expect(await area.evaluate((e) => getComputedStyle(e).overflowY)).toBe("visible");
});

test("a table's rows, a window and Settings' tables fade under what stays", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const [id] = await manyPosts(frank);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1300, height: 640 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const table = page.locator(".tblwrap");
  await expect(table.getByText("Tall 12", { exact: true })).toBeAttached({ timeout: 20_000 });
  expect(await fade(table, "::before")).toBe(0);
  await table.evaluate((e) => e.scrollTo(0, 200));
  await expect.poll(() => fade(table, "::before")).toBe(28);
  // It starts where the headings end.
  const at = await table.evaluate((e) => [parseFloat(getComputedStyle(e, "::before").top), e.querySelector("thead")!.getBoundingClientRect().height]);
  expect(at[0]).toBeCloseTo(at[1], 0);

  await page.goto(`${APP_URL}/creatives/${id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click({ timeout: 20_000 });
  const tabs = page.locator(".modal-b > .mtabs");
  await expect(tabs).toBeVisible();
  expect(await fade(tabs, "::after")).toBe(0);
  await page.locator(".modal-b").evaluate((e) => e.scrollTo(0, 150));
  await expect.poll(() => fade(tabs, "::after")).toBe(28);

  await page.goto(`${APP_URL}/settings/team/users`);
  const head = page.locator(".teamtbl .crow.head");
  await expect(head).toBeVisible({ timeout: 20_000 });
  await page.setViewportSize({ width: 1300, height: 220 });
  expect(await fade(head, "::after")).toBe(0);
  await page.locator(".setmain").evaluate((e) => e.scrollTo(0, 9000));
  await expect.poll(() => fade(head, "::after")).toBe(28);
});

test("the clients' and a client's projects' headings stay at the top of the page", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await admin.from("clients").insert(Array.from({ length: 8 }, (_, i) => ({ agency_id: frank.agencyId, name: `Client ${i + 1}` })));
  const { error } = await admin.from("projects").insert(Array.from({ length: 12 }, (_, i) => ({ agency_id: frank.agencyId, client_id: frank.clientId, name: `Project ${i + 1}`, delivery: "scheduled" })));
  expect(error).toBeNull();
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1300, height: 560 });
  for (const [path, row] of [["/dashboard", "Client 8"], [`/clients/${frank.clientId}`, "Project 12"]]) {
    await page.goto(`${APP_URL}${path}`);
    const head = page.locator(".clients > .crow.head");
    await expect(page.locator(".crow", { hasText: row })).toBeAttached({ timeout: 20_000 });
    const view = page.locator(".view.on");
    expect(await fade(head, "::after")).toBe(0);
    await page.locator(".clients .crow").nth(1).hover();
    await page.mouse.wheel(0, 380);
    await expect.poll(async () => (await top(head)) - (await top(view))).toBe(0);
    await expect.poll(() => fade(head, "::after")).toBe(28);
    // Over the rows, their Health too.
    const box = (await head.boundingBox())!;
    for (const x of [box.x + 60, box.x + box.width - 40])
      expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest(".crow.head"), [x, box.y + box.height / 2])).toBe(true);
    // Back where it was.
    await view.evaluate((e) => e.scrollTo(0, 0));
    await expect.poll(() => fade(head, "::after")).toBe(0);
  }
});
