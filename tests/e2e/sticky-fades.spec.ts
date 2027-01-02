import { createClient } from "@supabase/supabase-js";
import type { Locator } from "@playwright/test";
import { test, expect, APP_URL, PHONE_VIEWPORT, type Frank } from "./fixtures";
import { overviewHash, sectionSource } from "@/lib/strategy-overview";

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
  expect(await fade(area, "::before")).toBe(36);
  expect(await places()).toEqual(was);
  // Its last block can be reached, and a number still brings its own to view,
  // clear of the fade.
  await page.mouse.wheel(0, 9000);
  await expect(page.locator(".home-scroll .home-block").last()).toBeInViewport();
  await page.locator(".home-stats .stat", { hasText: "Due Soon" }).click();
  const posts = page.locator(".home-block", { has: page.getByRole("group", { name: "Which posts" }) });
  await expect(posts.locator(".home-block-h")).toBeInViewport({ ratio: 1 });
  await expect.poll(async () => (await top(posts)) - (await top(area))).toBeGreaterThanOrEqual(36);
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
  await expect.poll(() => fade(table, "::before")).toBe(36);
  // It starts where the headings end.
  const at = await table.evaluate((e) => [parseFloat(getComputedStyle(e, "::before").top), e.querySelector("thead")!.getBoundingClientRect().height]);
  expect(at[0]).toBeCloseTo(at[1], 0);

  await page.goto(`${APP_URL}/creatives/${id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click({ timeout: 20_000 });
  const tabs = page.locator(".modal-b > .mtabs");
  await expect(tabs).toBeVisible();
  expect(await fade(tabs, "::after")).toBe(0);
  await page.locator(".modal-b").evaluate((e) => e.scrollTo(0, 150));
  await expect.poll(() => fade(tabs, "::after")).toBe(36);

  await page.goto(`${APP_URL}/settings/team/users`);
  const head = page.locator(".teamtbl .crow.head");
  await expect(head).toBeVisible({ timeout: 20_000 });
  await page.setViewportSize({ width: 1300, height: 220 });
  expect(await fade(head, "::after")).toBe(0);
  await page.locator(".setmain").evaluate((e) => e.scrollTo(0, 9000));
  await expect.poll(() => fade(head, "::after")).toBe(36);
});

test("Clients and a client's page: the title stays, then the row of buttons and the headings hold under it", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await admin.from("clients").insert(Array.from({ length: 8 }, (_, i) => ({ agency_id: frank.agencyId, name: `Client ${i + 1}` })));
  const { error } = await admin.from("projects").insert(Array.from({ length: 12 }, (_, i) => ({ agency_id: frank.agencyId, client_id: frank.clientId, name: `Project ${i + 1}`, delivery: "scheduled" })));
  expect(error).toBeNull();
  // The longest a description can be.
  expect((await admin.from("clients").update({ description: "What they make, and for whom. ".repeat(20).slice(0, 500) }).eq("id", frank.clientId)).error).toBeNull();
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1300, height: 760 });
  // Each list's last row: projects made at the same moment run A to Z.
  for (const [path, row, above] of [["/dashboard", "Client 8", ".stats"], [`/clients/${frank.clientId}`, "Project 9", ".brandrem-grid"]]) {
    await page.goto(`${APP_URL}${path}`);
    const [title, area, bar, head] = [page.locator(".listpage h1"), page.locator(".list-scroll"), page.locator(".list-scroll > .secthead"), page.locator(".clients > .crow.head")];
    await expect(page.locator(".crow", { hasText: row })).toBeAttached({ timeout: 20_000 });
    await expect(page.locator(above)).toBeInViewport();
    const was = await top(title);
    expect(await fade(head, "::after")).toBe(0);
    await area.hover();
    // What's above the list fades under the title as it goes.
    await page.mouse.wheel(0, 40);
    await expect.poll(() => fade(area, "::before")).toBe(36);
    await page.mouse.wheel(0, 2000);
    // What's above the list has gone; its buttons and headings are under
    // the title, one under the other, with the last row in sight.
    await expect(page.locator(".crow", { hasText: row })).toBeInViewport({ ratio: 1 });
    await expect(page.locator(above)).not.toBeInViewport();
    await expect.poll(async () => (await top(bar)) - (await top(area))).toBe(0);
    expect(Math.abs((await top(head)) - (await top(bar)) - (await bar.boundingBox())!.height)).toBeLessThanOrEqual(1);
    expect(await top(title)).toBe(was);
    // Never the page itself.
    expect(await page.locator(".view.on").evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
    await expect.poll(() => fade(head, "::after")).toBe(36);
    // Both over the rows, whose Health opens a card, and still worked.
    for (const l of [head, bar]) {
      const box = (await l.boundingBox())!;
      for (const x of [box.x + 60, box.x + box.width - 40])
        expect(await l.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x, y)), [x, box.y + box.height / 2])).toBe(true);
    }
    await bar.getByRole("button", { name: /^Archived/ }).click();
    await expect(page.locator(".list-scroll .empty")).toBeVisible();
    await bar.getByRole("button", { name: /^Active/ }).click();
    await expect(head).toBeVisible();
  }
});

// Reported directly, 2 Jan 2027: what opens when pointed at, unseen till
// then, made a page with nothing more to show scroll.
test("a client's page that fits doesn't scroll, and a Health card opens inside the window", async ({ page, frank }) => {
  const voice = { kind: "text", title: "Voice", body: "Warm and plain." };
  await admin.from("knowledge_entries").insert({ ...voice, agency_id: frank.agencyId, client_id: frank.clientId, section: "tone" });
  // Written already, so none is asked for.
  const overview = Array.from({ length: 30 }, (_, i) => `Line ${i + 1} on how they sound.`).join("\n");
  expect((await admin.from("client_strategy_overviews").insert({ client_id: frank.clientId, section: "tone", overview, source_hash: overviewHash(sectionSource([voice as never]), "tone") })).error).toBeNull();
  await admin.from("creatives").update({ stage: 4, status_id: null, scheduled_at: new Date().toISOString() }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1600, height: 800 });
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  const health = page.locator(".pjhealth .health");
  await expect(health.locator(".health-pill")).toHaveText(/\d/, { timeout: 20_000 });
  const box = page.locator(".brandrem-box", { hasText: "Tone of Voice" });
  await expect(box.locator(".brandrem-full")).toBeAttached();
  const more = () => page.locator(".list-scroll").evaluate((e) => e.scrollHeight - e.clientHeight);
  expect(await more()).toBe(0);
  // Health, near the foot: all of its card in sight, and still no scroll.
  await health.hover();
  await expect(health.locator(".health-card")).toBeInViewport({ ratio: 1 });
  await expect(health.locator(".health-card")).toHaveCSS("opacity", "1");
  expect(await more()).toBe(0);
  // The whole overview still opens over its box.
  await box.hover();
  await expect(box.locator(".brandrem-full li").nth(20)).toBeInViewport();
  await page.mouse.move(700, 120);
  await expect.poll(more).toBe(0);
});
