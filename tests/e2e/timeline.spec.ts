import { deflateSync, crc32 } from "node:zlib";
import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, PHONE_VIEWPORT, type Frank } from "./fixtures";

// A Project's Timeline (direct instruction, 2 Jan 2027): days down a line,
// posts beside them, plain cards behind each creative, its versions sliding
// out on a click or tap, each with its own preview.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function png(w: number, h: number, [r, g, b]: number[]) {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3).map((_, i) => [r, g, b][i % 3])]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.concat(Array(h).fill(row)))), chunk("IEND", Buffer.alloc(0))]);
}
const COLOURS = [[227, 83, 54], [244, 164, 96], [76, 175, 80], [0, 123, 255], [109, 79, 194], [255, 85, 144], [20, 75, 92], [150, 150, 30]];

async function artwork(frank: Frank, creativeId: string, count: number, w = 400, h = 500) {
  const by = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  for (let n = 1; n <= count; n++) {
    const body = png(w, h, COLOURS[n - 1]);
    const key = `${frank.agencyId}/${creativeId}/${crypto.randomUUID()}-v${n}.png`;
    expect((await admin.storage.from("assets").upload(key, body, { contentType: "image/png" })).error).toBeNull();
    const { data: asset, error } = await admin
      .from("assets")
      .insert({ agency_id: frank.agencyId, storage_key: key, filename: `v${n}.png`, mime_type: "image/png", bytes: body.length, created_by: by })
      .select("id")
      .single();
    expect(error).toBeNull();
    expect((await admin.from("creative_versions").insert({ creative_id: creativeId, version_no: n, asset_id: asset!.id, created_by: by })).error).toBeNull();
  }
}

// March 2027: three versions alone on the 1st, one and two on the 2nd,
// eight on the 9th; one with no date.
async function seed(frank: Frank) {
  const project = await frank.createContinuousProject();
  const make = (name: string, dueOn?: string) => frank.createContinuousCreative(project, { name, dueOn, stage: 4 });
  const three = await make("Three versions", "2027-03-01");
  const one = await make("One version", "2027-03-02");
  const two = await make("Two versions", "2027-03-02");
  const many = await make("Many versions", "2027-03-09");
  await make("None yet", "2027-03-09");
  const idea = await make("No date yet");
  await Promise.all([artwork(frank, three, 3), artwork(frank, one, 1), artwork(frank, two, 2, 600, 400), artwork(frank, many, 8)]);
  await admin.from("creatives").update({ stage: 4, status_id: null }).in("id", [three, one, two, many]);
  await admin.from("creatives").update({ stage: 1, status_id: null }).eq("id", idea);
  return { project, three };
}

test("the Timeline: days down, versions sliding out, each with its preview", async ({ page, browser, frank }) => {
  test.setTimeout(150_000);
  const { project, three } = await seed(frank);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${APP_URL}/projects/${project}?month=2027-03`);
  await page.getByRole("button", { name: "Timeline", exact: true }).click({ timeout: 20_000 });
  // Straight after Table.
  await expect(page.locator(".tray[aria-label=View] button")).toHaveText(["Table", "Timeline", "Board", "Calendar"]);
  const day = page.locator(".tl-day");
  await expect(day.locator(".tl-date")).toHaveText(["Mon, 1 Mar", "Tue, 2 Mar", "Tue, 9 Mar", "No Due Date"]);
  await expect(day.nth(1).locator(".tl-name")).toHaveText(["One version", "Two versions"]);
  // A day's posts by name, whichever was touched last.
  await expect(day.nth(2).locator(".tl-name")).toHaveText(["Many versions", "None yet"]);
  await expect(page.locator(".tl-day.undated .tl-name")).toHaveText(["No date yet"]);

  const post = (name: string) => page.locator(".tl-post", { has: page.locator(".tl-name", { hasText: name }) });
  const cards = (name: string) => post(name).locator(".tl-card");
  const lefts = (name: string) => cards(name).evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
  await expect(cards("One version")).toHaveCount(1);
  await expect(post("One version").locator(".tl-v")).toHaveCount(0);
  await expect(cards("Three versions").first().locator(".tl-v")).toHaveText("V3");
  // Each in its work's own shape, a social post's too, none of it cut off.
  const ratio = (name: string) => cards(name).first().locator(".tl-art").evaluate((e) => Math.round((e.clientWidth / e.clientHeight) * 10) / 10);
  await expect.poll(() => ratio("Three versions")).toBe(0.8);
  await expect.poll(() => ratio("Two versions")).toBe(1.5);

  // Behind a creative, two plain cards however many versions it has, from
  // two up.
  await expect(post("Three versions").locator(".tl-behind")).toHaveCount(2);
  await expect(post("Two versions").locator(".tl-behind")).toHaveCount(2);
  await expect(post("One version").locator(".tl-behind")).toHaveCount(0);
  await expect(post("None yet").locator(".tl-behind")).toHaveCount(0);
  await expect(cards("Three versions").nth(1)).toBeHidden();
  // Creatives and names from one edge, in from the dates; each name close
  // under its own work, tall or wide.
  const edge = (s: string) => page.locator(s).first().evaluate((e) => Math.round(e.getBoundingClientRect().left));
  expect(new Set([await edge(".tl-card"), await edge(".tl-name"), await edge(".tl-state")]).size).toBe(1);
  expect((await edge(".tl-card")) - (await edge(".tl-date"))).toBeGreaterThan(25);
  for (const name of ["Three versions", "Two versions", "None yet"]) {
    const [art, title] = await Promise.all([cards(name).first().boundingBox(), post(name).locator(".tl-name").boundingBox()]);
    expect(title!.y - (art!.y + art!.height)).toBeLessThanOrEqual(10);
  }
  // Its format, as the table's pill.
  await expect(post("One version").locator(".fmtchip")).toHaveText([/\S/]);
  // A week between the 2nd and the 9th.
  await expect(page.locator(".tl-gap")).toHaveText(["7 days"]);

  // Pointed at: the latest's preview beside it, and nothing else moves.
  const shownFile = async () => decodeURIComponent((await page.locator(".evpop img[alt='Three versions']").getAttribute("src")) ?? "");
  const [was] = await lefts("Three versions");
  await cards("Three versions").first().hover();
  await expect.poll(shownFile).toMatch(/-v3/);
  await expect(post("Three versions")).not.toHaveClass(/open/);
  // The cards behind turn blue pointed at themselves, and only then.
  const edgeColour = () => post("Three versions").locator(".tl-behind").first().evaluate((e) => getComputedStyle(e).borderTopColor);
  const plain = await edgeColour();
  const front = (await cards("Three versions").first().boundingBox())!;
  await page.mouse.move(front.x + front.width + 5, front.y + 40, { steps: 3 });
  await expect.poll(edgeColour).toBe("rgb(0, 123, 255)");
  // Up as they come, still clear of the date.
  await page.waitForTimeout(250);
  const behindTop = await post("Three versions").locator(".tl-behind").last().evaluate((e) => e.getBoundingClientRect().top);
  const dateBox = (await day.first().locator(".tl-date").boundingBox())!;
  expect(behindTop - (dateBox.y + dateBox.height)).toBeGreaterThan(8);
  expect(plain).not.toBe("rgb(0, 123, 255)");
  await cards("Three versions").first().hover();
  await expect.poll(edgeColour).toBe(plain);
  // See Versions (direct instruction): beside it, half way down, only
  // where there's more than one. Blue with the cards, whichever's pointed at.
  await expect(page.locator(".tl-all")).toHaveText(Array(3).fill("See Versions"));
  await expect(post("One version").locator(".tl-all")).toHaveCount(0);
  const all = post("Three versions").locator(".tl-all");
  const link = (await all.boundingBox())!;
  expect(Math.abs(link.y + link.height / 2 - (front.y + front.height / 2))).toBeLessThan(2);
  expect(link.x - (front.x + front.width)).toBeGreaterThan(16);
  // A long title runs as far as the link does, then wraps (direct
  // instruction), the post no wider for it.
  const title = day.first().locator(".tl-name");
  const ends = () => title.evaluate((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return [e.getBoundingClientRect().right, r.getBoundingClientRect().width, e.clientHeight, e.closest(".tl-post")!.clientWidth];
  });
  const [right, , oneLine, wide] = await ends();
  expect(Math.abs(right - (link.x + link.width))).toBeLessThan(2);
  const set = (text: string) => title.evaluate((e, t) => void (e.lastChild!.textContent = t), text);
  await set("12:30 Theory Unhinged - Fear Factor");
  expect((await ends())[1]).toBeGreaterThan(200);
  expect((await ends())[2]).toBe(oneLine);
  await set("12:30 Theory Unhinged - Fear Factor, the one with the dog");
  expect((await ends())[2]).toBeGreaterThan(oneLine * 1.5);
  expect((await ends())[3]).toBe(wide);
  await set("Three versions");
  // The preview leaves it clear, to go to from the creative.
  expect((await page.locator(".evpop").boundingBox())!.x).toBeGreaterThan(link.x + link.width);
  const linkLook = () => all.evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).textDecorationLine]);
  expect((await linkLook())[1]).toBe("none");
  await all.hover();
  await expect.poll(linkLook).toEqual(["rgb(0, 123, 255)", "underline"]);
  await expect.poll(edgeColour).toBe("rgb(0, 123, 255)");
  await all.click();
  await expect(post("Three versions")).toHaveClass(/open/);
  await expect(all).toBeHidden();
  await page.waitForTimeout(800);
  await page.keyboard.press("Escape");
  await expect(post("Three versions")).not.toHaveClass(/open/);
  await page.mouse.move(1400, 990);
  await page.waitForTimeout(600);
  // Clicked: the oldest stays put, the newer ones to its right.
  await cards("Three versions").first().click();
  await expect(post("Three versions")).toHaveClass(/open/);
  await expect(cards("Three versions").locator(".tl-v")).toHaveText(["V3", "V2", "V1"]);
  await expect.poll(async () => { const [a, b, c] = await lefts("Three versions"); return c === was && a - b > 60 && b - c > 60; }).toBe(true);
  await expect(cards("Three versions").nth(1)).toBeVisible();
  // Each one's own creative in the preview, beside them all.
  await expect.poll(shownFile).toMatch(/-v3/);
  // V1 has slid under the pointer: still the latest's until it moves.
  await page.waitForTimeout(600);
  expect(await shownFile()).toMatch(/-v3/);
  await expect(cards("Three versions").first()).toHaveClass(/lit/);
  await cards("Three versions").nth(2).hover({ position: { x: 20, y: 120 } });
  await expect.poll(shownFile).toMatch(/-v1/);
  await expect(cards("Three versions").nth(2)).toHaveClass(/lit/);
  // Still out once the pointer's gone; closed by its button, which the
  // preview doesn't cover, by Esc, and by a click elsewhere.
  await page.mouse.move(1400, 990);
  await expect(page.locator(".evpop")).toHaveCount(0);
  await expect(post("Three versions")).toHaveClass(/open/);
  const shut = post("Three versions").getByRole("button", { name: "Close Versions" });
  await expect(shut).toHaveText("Close Versions");
  // After the last, half way down it; blue, and every version outlined with
  // it, pointed at (direct instruction).
  const last = (await cards("Three versions").first().boundingBox())!;
  const words = (await shut.boundingBox())!;
  expect(words.x - (last.x + last.width)).toBeGreaterThan(10);
  expect(Math.abs(words.y + words.height / 2 - (last.y + last.height / 2))).toBeLessThan(2);
  const outlined = () => cards("Three versions").evaluateAll((els) => els.filter((e) => getComputedStyle(e).boxShadow.includes("rgb(0, 123, 255)")).length);
  await cards("Three versions").nth(1).hover();
  await expect.poll(outlined).toBe(1);
  await expect.poll(async () => (await page.locator(".evpop").boundingBox())?.x ?? 0).toBeGreaterThan(words.x + words.width);
  await page.mouse.move(1400, 990);
  await shut.hover();
  await expect.poll(outlined).toBe(3);
  await expect(shut).toHaveCSS("color", "rgb(0, 123, 255)");
  await expect(shut).toHaveCSS("text-decoration-line", "underline");
  await page.mouse.move(1400, 990);
  for (const way of [() => shut.click(), () => page.keyboard.press("Escape"), () => page.mouse.click(1400, 990)]) {
    await way();
    await expect(post("Three versions")).not.toHaveClass(/open/);
    await expect(shut).toHaveCount(0);
    await page.mouse.move(1400, 990);
    await cards("Three versions").first().click();
    await expect(post("Three versions")).toHaveClass(/open/);
    await page.mouse.move(1400, 990);
  }

  // The same further along the row; opening one closes another.
  const [stays] = await lefts("Two versions");
  await cards("Two versions").first().click();
  await expect(post("Three versions")).not.toHaveClass(/open/);
  // What they slide over steps back.
  await expect(post("One version")).toHaveCSS("opacity", "0.2");
  await expect.poll(async () => { const [a, b] = await lefts("Two versions"); return b === stays && a - b > 60; }).toBe(true);
  await page.keyboard.press("Escape");
  await page.mouse.move(1400, 990);
  await expect(page.locator(".evpop")).toHaveCount(0);

  // The latest six of eight, and how many more.
  await page.setViewportSize({ width: 1260, height: 900 });
  await cards("Many versions").first().click();
  await expect(cards("Many versions")).toHaveCount(6);
  await expect(post("Many versions").locator(".tl-more")).toHaveText("+2");
  await page.waitForTimeout(600);
  // Whichever's pointed at, the preview covers none of them, on the screen
  // whole: each can always be seen and gone to.
  const over = async (i: number) => {
    const at = (await cards("Many versions").nth(i).boundingBox())!;
    await page.mouse.move(at.x + at.width / 2, at.y + 60, { steps: 4 });
    await expect(cards("Many versions").nth(i)).toHaveClass(/lit/);
  };
  for (const i of [5, 4, 2, 0]) {
    await over(i);
    await page.waitForTimeout(500);
    const pop = (await page.locator(".evpop").boundingBox())!;
    for (const card of await cards("Many versions").all()) {
      const b = (await card.boundingBox())!;
      expect(b.x + b.width <= pop.x || b.x >= pop.x + pop.width || b.y + b.height <= pop.y || b.y >= pop.y + pop.height).toBe(true);
    }
    expect(pop.y >= 0 && pop.y + pop.height <= 900).toBe(true);
  }
  // All in the row: nothing to scroll, and no tip.
  const rail = post("Many versions").locator(".tl-rail");
  const more = () => rail.evaluate((e) => e.scrollWidth - e.clientWidth);
  expect(await more()).toBeLessThanOrEqual(1);
  await expect(page.locator(".scrollhint-tip")).toHaveCount(0);

  // Past the row's end: the oldest still stays put, and they scroll.
  await page.keyboard.press("Escape");
  await page.mouse.move(990, 10);
  await page.setViewportSize({ width: 920, height: 900 });
  await page.addStyleTag({ content: ".timeline { --tl: 320px; }" });
  await page.waitForTimeout(500);
  const [held] = await lefts("Many versions");
  await cards("Many versions").first().click();
  await page.waitForTimeout(700);
  expect((await lefts("Many versions"))[5]).toBe(held);
  expect(await more()).toBeGreaterThan(100);
  await over(5);
  await expect(page.locator(".scrollhint-tip")).toHaveText(/Scroll\s*for more/);
  await page.mouse.wheel(2000, 0);
  await expect(page.locator(".scrollhint-tip")).toHaveCount(0);
  await expect.poll(more).toBeGreaterThan(100);
  await expect(cards("Many versions").first()).toBeInViewport({ ratio: 0.9 });
  // The preview's of what has come under the pointer.
  await expect(cards("Many versions").nth(5)).not.toHaveClass(/lit/);
  await expect(post("Many versions").locator(".tl-card.lit")).toHaveCount(1);
  await expect(post("Many versions").getByRole("button", { name: "Close Versions" })).toBeInViewport({ ratio: 1 });
  // Stopped between two of them, it's of neither.
  const [lit, strip] = [(await post("Many versions").locator(".tl-card.lit").boundingBox())!, (await rail.boundingBox())!];
  const pointer = strip.x + 10 + lit.width / 2;
  await rail.evaluate((e, by) => e.scrollBy(by, 0), lit.x - 5 - pointer);
  await expect(page.locator(".evpop")).toHaveCount(0);
  await expect(post("Many versions").locator(".tl-card.lit")).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.keyboard.press("Escape");
  await page.mouse.move(1400, 990);

  // A version out opens the post, as one with a single version does at once.
  await cards("One version").first().click();
  await page.waitForURL(/\/creatives\//);
  await page.goto(`${APP_URL}/projects/${project}?month=2027-03`);
  await expect(cards("Three versions").first().locator(".tl-v")).toHaveText("V3", { timeout: 20_000 });
  await cards("Three versions").first().click();
  await page.waitForTimeout(500);
  await cards("Three versions").nth(1).click();
  await page.waitForURL(new RegExp(`/creatives/${three}`));
  await page.goto(`${APP_URL}/projects/${project}?month=2027-03`);
  await expect(page.locator(".timeline")).toBeVisible();

  // A client has it too, without the one with no date.
  const other = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await frank.loginAsClient(other);
  await other.goto(`${APP_URL}/projects/${project}?month=2027-03`);
  await other.getByRole("button", { name: "Timeline", exact: true }).click({ timeout: 20_000 });
  await expect(other.locator(".tl-name")).toHaveText(["Three versions", "One version", "Two versions", "Many versions", "None yet"]);
  await other.close();
});

// Real dates: last month's 10th, and around today.
const monthOf = (by: number) => {
  const d = new Date();
  const at = new Date(d.getFullYear(), d.getMonth() + by, 1);
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}`;
};

test("the Timeline says what's overdue, to the team only", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  const project = await frank.createContinuousProject();
  const last = monthOf(-1);
  await Promise.all([
    frank.createContinuousCreative(project, { name: "Late one", dueOn: `${last}-10`, stage: 4 }),
    frank.createContinuousCreative(project, { name: "Approved one", dueOn: `${last}-10`, stage: 5 }),
  ]);
  await frank.loginAsStaff(page);
  const open = async (p: typeof page) => {
    await p.goto(`${APP_URL}/projects/${project}?month=${last}`);
    await p.getByRole("button", { name: "Timeline", exact: true }).click({ timeout: 20_000 });
    await expect(p.locator(".tl-name")).toHaveText(["Approved one", "Late one"]);
  };
  await open(page);
  await expect(page.locator(".tl-late")).toHaveCount(1);
  await expect(page.locator(".tl-post", { hasText: "Late one" }).locator(".tl-card .tl-late")).toHaveText("Overdue");
  const client = await browser.newPage();
  await frank.loginAsClient(client);
  await open(client);
  await expect(client.locator(".tl-late")).toHaveCount(0);
  await client.close();
});

test("the Timeline opens at today", async ({ page, frank }) => {
  test.setTimeout(90_000);
  test.skip(new Date().getDate() === 1, "nothing in the month comes before today");
  const project = await frank.createContinuousProject();
  const now = monthOf(0);
  await Promise.all(Array.from({ length: 22 }, (_, i) => frank.createContinuousCreative(project, { name: `Post ${i + 1}`, dueOn: `${now}-${i < 14 ? "01" : "28"}`, stage: 4 })));
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1200, height: 700 });
  await page.goto(`${APP_URL}/projects/${project}?month=${now}`);
  await page.getByRole("button", { name: "Timeline", exact: true }).click({ timeout: 20_000 });
  await expect(page.locator(".tl-day.today .tl-date")).toBeInViewport();
  await page.waitForTimeout(800);
  // Just under the view's buttons, which stay.
  const box = page.locator(".inplace");
  expect((await page.locator(".tl-day.today .tl-date").boundingBox())!.y - (await box.boundingBox())!.y).toBeLessThan(120);
  await expect(page.getByRole("button", { name: "Timeline", exact: true })).toBeInViewport();
  await expect(page.locator(".tl-name", { hasText: /^Post 1$/ })).not.toBeInViewport();
  // In sight already, on a tall enough window: it stays at the top.
  await page.setViewportSize({ width: 1920, height: 2000 });
  await page.reload();
  await expect(page.locator(".tl-day.today .tl-date")).toBeInViewport();
  await page.waitForTimeout(800);
  expect(await box.evaluate((e) => e.scrollTop)).toBe(0);
});

test("the Timeline on a phone: a tap slides the versions out, the next opens the post", async ({ browser, frank }) => {
  test.setTimeout(120_000);
  const { project, three } = await seed(frank);
  const context = await browser.newContext({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${project}?month=2027-03`);
  await page.getByRole("button", { name: "Timeline", exact: true }).click({ timeout: 20_000 });
  await expect(page.locator(".tl-date")).toHaveText(["Mon, 1 Mar", "Tue, 2 Mar", "Tue, 9 Mar"]);
  const post = page.locator(".tl-post").first();
  await expect(post.locator(".tl-all")).toBeHidden();
  await post.locator(".tl-card").first().tap();
  await expect(post).toHaveClass(/open/);
  await expect(page.locator(".evpop")).toHaveCount(0);
  // The strip on the screen, the page no wider, and the latest a swipe away.
  await page.waitForTimeout(500);
  await expect(post.locator(".tl-close svg")).toBeVisible();
  await expect(post.locator(".tl-close span")).toBeHidden();
  const rail = post.locator(".tl-rail");
  expect(await rail.evaluate((e) => e.getBoundingClientRect().right)).toBeLessThanOrEqual(PHONE_VIEWPORT.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE_VIEWPORT.width);
  await rail.evaluate((e) => e.scrollTo({ left: 9999 }));
  await expect(post.locator(".tl-card").first()).toBeInViewport({ ratio: 0.95 });
  // A tap elsewhere puts them back.
  await page.locator(".tl-date").nth(1).tap();
  await expect(post).not.toHaveClass(/open/);
  await post.locator(".tl-card").first().tap();
  await expect(post).toHaveClass(/open/);
  await page.waitForTimeout(400);
  await post.locator(".tl-card").nth(1).tap();
  await page.waitForURL(new RegExp(`/creatives/${three}`));
  await context.close();
});

// A planner's (direct instruction, 2 Jan 2027).
async function plan(frank: Frank, posts: { name: string; at: string | null; stage?: number; format?: string }[]) {
  const by = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  // The fixture's own post out of the way.
  await admin.from("creatives").delete().eq("project_id", frank.projectId);
  const { data, error } = await admin
    .from("creatives")
    .insert(posts.map((p) => ({ project_id: frank.projectId, name: p.name, format: p.format ?? "ig_feed", stage: p.stage ?? 4, scheduled_at: p.at && new Date(p.at).toISOString(), created_by: by })))
    .select("id, name");
  expect(error).toBeNull();
  return Object.fromEntries(data!.map((c) => [c.name, c.id as string]));
}

test("a planner's Timeline: by Planned Date and time, and its empty days to the team", async ({ page, browser, frank }) => {
  test.setTimeout(120_000);
  const ids = await plan(frank, [
    { name: "Evening", at: "2027-03-01T18:30:00" },
    { name: "Morning", at: "2027-03-01T09:00:00" },
    { name: "Soon after", at: "2027-03-04T10:00:00" },
    { name: "Carousel", at: "2027-03-08T10:00:00", format: "ig_carousel" },
    { name: "Approved", at: "2027-03-15T10:00:00", stage: 5 },
    { name: "An idea", at: null, stage: 1 },
  ]);
  await artwork(frank, ids.Morning, 3);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}?month=2027-03`);
  await page.getByRole("button", { name: "Timeline", exact: true }).click({ timeout: 20_000 });
  await expect(page.locator(".tray[aria-label=View] button")).toHaveText(["Table", "Timeline", "Board", "Calendar"]);
  await expect(page.locator(".tl-date")).toHaveText(["Mon, 1 Mar", "Thu, 4 Mar", "Mon, 8 Mar", "Mon, 15 Mar", "No Planned Date"]);
  await expect(page.locator(".tl-name")).toHaveText(["09:00Morning", "18:30Evening", "10:00Soon after", "10:00Carousel", "10:00Approved", "An idea"]);
  // Two days empty aren't said, three are.
  const gaps = page.locator(".tl-gap");
  await expect(gaps).toHaveText(["3 days with nothing planned", "6 days with nothing planned"]);
  await expect(page.locator(".callegend")).toBeHidden();

  // The versions and their previews, as a Project's.
  const morning = page.locator(".tl-post", { hasText: "Morning" });
  await morning.locator(".tl-card").first().click();
  await expect(morning.locator(".tl-card .tl-v")).toHaveText(["V3", "V2", "V1"]);
  await page.waitForTimeout(600);
  await morning.locator(".tl-card").nth(2).hover({ position: { x: 20, y: 120 } });
  await expect.poll(async () => decodeURIComponent((await page.locator(".evpop img[alt='Morning']").getAttribute("src")) ?? "")).toMatch(/-v1/);
  await page.keyboard.press("Escape");
  await page.mouse.move(1400, 990);

  // A post the filters hide isn't nothing planned.
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByRole("button", { name: "Format", exact: true }).or(page.getByLabel("Format", { exact: true })).first().click();
  await page.getByRole("checkbox", { name: /^Carousel/ }).first().click();
  await expect(page.locator(".tl-post", { hasText: "Soon after" })).toBeVisible();
  await expect(page.locator(".tl-post", { hasText: "Carousel" })).toHaveCount(0);
  await expect(gaps).toHaveCount(0);

  // A post opens, and back is still the Timeline.
  await page.locator(".tl-name", { hasText: "Soon after" }).click();
  await page.waitForURL(new RegExp(`/creatives/${ids["Soon after"]}`));
  await page.goto(`${APP_URL}/projects/${frank.projectId}?month=2027-03`);
  await expect(page.locator(".timeline")).toBeVisible();

  const client = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await frank.loginAsClient(client);
  await client.goto(`${APP_URL}/projects/${frank.projectId}?month=2027-03`);
  await client.getByRole("button", { name: "Timeline", exact: true }).click({ timeout: 20_000 });
  await expect(client.locator(".tray[aria-label=View] button")).toHaveText(["Table", "Timeline", "Calendar"]);
  await expect(client.locator(".tl-name")).toHaveCount(5);
  await expect(client.locator(".tl-gap")).toHaveCount(0);
  await client.close();
});

test("a planner's Timeline says what's overdue, to the team, and not once live", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  const last = monthOf(-1);
  await plan(frank, [
    { name: "Late one", at: `${last}-10T10:00:00` },
    { name: "Approved one", at: `${last}-10T11:00:00`, stage: 5 },
    { name: "Live one", at: `${last}-10T12:00:00`, stage: 6 },
  ]);
  await frank.loginAsStaff(page);
  const open = async (p: typeof page) => {
    await p.goto(`${APP_URL}/projects/${frank.projectId}?month=${last}`);
    await p.getByRole("button", { name: "Timeline", exact: true }).click({ timeout: 20_000 });
    await expect(p.locator(".tl-name")).toHaveText([/Late one/, /Approved one/, /Live one/]);
  };
  await open(page);
  await expect(page.locator(".tl-late")).toHaveCount(1);
  await expect(page.locator(".tl-post", { hasText: "Late one" }).locator(".tl-late")).toHaveText("Overdue");
  await expect(page.locator(".tl-post", { hasText: "Live one" }).locator(".stg")).toHaveText(/Live/);
  const client = await browser.newPage();
  await frank.loginAsClient(client);
  await open(client);
  await expect(client.locator(".tl-late")).toHaveCount(0);
  await client.close();
});

test("Timeline and Calendar scroll under the month and views, as the Table does", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const project = await frank.createContinuousProject();
  const day = (i: number) => `2027-03-${String(i + 1).padStart(2, "0")}`;
  await plan(frank, Array.from({ length: 30 }, (_, i) => ({ name: `Post ${i + 1}`, at: `${day(i)}T10:00:00` })));
  await Promise.all(Array.from({ length: 12 }, (_, i) => frank.createContinuousCreative(project, { name: `Asset ${i + 1}`, dueOn: day(i * 2), stage: 4 })));
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 760 });
  const views = page.locator(".tray[aria-label=View]");
  for (const id of [frank.projectId, project]) {
    await page.goto(`${APP_URL}/projects/${id}?month=2027-03`);
    for (const view of ["Timeline", "Calendar"]) {
      await page.getByRole("button", { name: view, exact: true }).click({ timeout: 20_000 });
      const box = page.locator(".inplace");
      await expect(box.locator(".tl-post, .ev").first()).toBeVisible();
      const was = (await views.boundingBox())!.y;
      const at = (await box.boundingBox())!;
      await page.mouse.move(at.x + 400, at.y + 200);
      await page.mouse.wheel(0, 500);
      await expect.poll(() => box.evaluate((e) => e.scrollTop)).toBeGreaterThan(200);
      expect((await views.boundingBox())!.y).toBe(was);
      expect(at.y + at.height).toBeLessThanOrEqual(760);
      // Nothing to scroll sideways.
      expect(await box.evaluate((e) => { e.scrollLeft = 50; return e.scrollLeft; })).toBe(0);
      if (view === "Calendar") expect(Math.abs((await page.locator(".calhead").boundingBox())!.y - at.y)).toBeLessThanOrEqual(1);
    }
  }
});

test("a planner's Timeline on a phone", async ({ browser, frank }) => {
  test.setTimeout(90_000);
  await plan(frank, [
    { name: "Evening", at: "2027-03-01T18:30:00" },
    { name: "Morning", at: "2027-03-01T09:00:00" },
  ]);
  const context = await browser.newContext({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}?month=2027-03`);
  await page.getByRole("button", { name: "Timeline", exact: true }).click({ timeout: 20_000 });
  await expect(page.locator(".tl-name")).toHaveText(["09:00Morning", "18:30Evening"]);
  await context.close();
});
