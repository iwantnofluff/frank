import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Close (phase254, asked directly 28 Dec 2026): for a comment that isn't
// being done. The team's only; it says who, when and why, to the client as
// well; Reopen brings it back.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const signedIn = async (email: string, password: string) => {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email, password });
  return { c, id: (await c.auth.getUser()).data.user!.id };
};
const SHOTS = process.env.SHOT_DIR;

test("the team closes a client's comment with why; the client sees it, here and on the link; Reopen brings it back", async ({ page, frank, browser }) => {
  test.setTimeout(120_000);
  const client = await signedIn(frank.clientEmail, frank.clientPassword);
  const { data: said } = await client.c
    .from("comments")
    .insert({ creative_id: frank.creativeId, author_id: client.id, body: "Make the logo bigger", visibility: "public", anchor: { type: "pin", x: 0.4, y: 0.4, n: 1 } })
    .select("id")
    .single();

  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`/creatives/${frank.creativeId}`);
  const card = page.locator(".cmt", { hasText: "Make the logo bigger" });
  await expect(page.locator(".cmts-h .n")).toHaveText("1 open", { timeout: 20_000 });

  // Escape and Cancel leave it.
  await card.getByRole("button", { name: "Close", exact: true }).click();
  const why = card.getByLabel("Why it's being closed (optional)");
  await expect(why).toBeFocused();
  await expect(card.getByText("The client sees this")).toBeVisible();
  if (SHOTS) await card.screenshot({ path: `${SHOTS}/box.png` });
  await why.press("Escape");
  await expect(why).toHaveCount(0);
  await expect(card).not.toHaveClass(/closed/);

  await card.getByRole("button", { name: "Close", exact: true }).click();
  await why.fill("Keeping the size, per the brand guide");
  await card.getByRole("button", { name: "Close Comment" }).click();
  await expect(card).toHaveClass(/closed/);
  await expect(card.locator(".cmt-closed")).toContainText(/^Closed by .+, /);
  await expect(card.locator(".cmt-closed-why")).toHaveText("Keeping the size, per the brand guide");
  await expect(card.locator(".cmt-closed-why")).toHaveCSS("font-style", "italic");
  const size = (l: ReturnType<typeof card.locator>) => l.evaluate((e) => getComputedStyle(e).fontSize);
  expect(await size(card.locator(".cmt-f .cmt-closed"))).toBe(await size(card.getByRole("button", { name: "Reopen" })));
  await expect(card.locator(".cmt-f .acts button")).toHaveText(["Reopen"]);
  await expect(page.locator(".cmts-h .n")).toHaveText("0 open");
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const row = () => admin.from("comments").select("closed, closed_reason, resolved_by").eq("id", said!.id).single().then((r) => r.data);
  await expect.poll(row).toEqual({ closed: true, closed_reason: "Keeping the size, per the brand guide", resolved_by: staffId });

  // Still said once the save and the live connection have come back.
  await page.waitForTimeout(1200);
  await expect(card.locator(".cmt-closed")).toContainText(/^Closed by \S/);

  // Its own place in the filter, not among the resolved.
  const filter = page.getByLabel("Show comments");
  await filter.selectOption("resolved");
  await expect(card).toHaveCount(0);
  await filter.selectOption("closed");
  await expect(card).toBeVisible();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/closed.png` });

  // The client: the same words, no Close of their own.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const theirs = await ctx.newPage();
  await frank.loginAsClient(theirs);
  await theirs.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const seen = theirs.locator(".cmt", { hasText: "Make the logo bigger" });
  await expect(seen.locator(".cmt-closed")).toContainText(/^Closed by \S.*, /, { timeout: 20_000 });
  await expect(seen.locator(".cmt-closed-why")).toContainText("Keeping the size");

  // The review link, on a computer and a phone.
  const token = await frank.createSharedLink();
  const link = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await link.goto(`${APP_URL}/review/${token}`);
  await expect(link.locator(".cmt.closed .cmt-closed-why")).toContainText("Keeping the size", { timeout: 20_000 });
  if (SHOTS) {
    await link.waitForTimeout(900);
    await link.screenshot({ path: `${SHOTS}/link.png` });
  }
  await link.setViewportSize({ width: 390, height: 844 });
  await link.reload();
  await expect(link.locator(".m-cmt.closed .cmt-closed-why")).toContainText("Keeping the size", { timeout: 20_000 });
  if (SHOTS) await link.locator(".m-cmt.closed").screenshot({ path: `${SHOTS}/link-phone.png` });
  await link.context().close();

  // Back to life, on the client's screen at once too.
  await filter.selectOption("all");
  await card.getByRole("button", { name: "Reopen" }).click();
  await expect(card).not.toHaveClass(/closed|resolved/);
  await expect(card.locator(".cmt-closed")).toHaveCount(0);
  await expect(page.locator(".cmts-h .n")).toHaveText("1 open");
  await expect.poll(row).toMatchObject({ closed: false, closed_reason: null });
  await expect(seen.locator(".cmt-closed")).toHaveCount(0, { timeout: 15_000 });
  await expect(seen.getByRole("button", { name: "Done" })).toBeVisible();
  await expect(seen.getByRole("button", { name: "Close", exact: true })).toHaveCount(0);
  await ctx.close();
});

test("a client can't close a comment, their own included, by any route", async ({ frank }) => {
  const client = await signedIn(frank.clientEmail, frank.clientPassword);
  const { data: c } = await client.c
    .from("comments")
    .insert({ creative_id: frank.creativeId, author_id: client.id, body: "Mine", visibility: "public" })
    .select("id")
    .single();
  const now = new Date().toISOString();
  const shut = await client.c.from("comments").update({ closed: true, resolved_at: now }).eq("id", c!.id).select("id");
  expect(shut.error?.message).toContain("Only the team can close a comment");
  // Resolving their own is still theirs.
  const done = await client.c.from("comments").update({ resolved_at: now, resolved_by: client.id }).eq("id", c!.id).select("closed").single();
  expect(done.data).toEqual({ closed: false });
});

test("a comment's actions and its Close box fit on one line, on a computer and a phone", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  // The widest its left gets: Private, and a two-figure version.
  const { data: version } = await admin.from("creative_versions").insert({ creative_id: frank.creativeId, version_no: 12, created_by: staff.id }).select("id").single();
  await staff.c.from("comments").insert({ creative_id: frank.creativeId, author_id: staff.id, body: "All five actions", visibility: "private", creative_version_id: version!.id });
  await frank.loginAsStaff(page);
  for (const width of [1440, 1100, 1024, 390, 360]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(`/creatives/${frank.creativeId}`);
    const card = page.locator(".cmt", { hasText: "All five actions" });
    await expect(card.locator(".cmt-f .acts button")).toHaveText(["Reply", "Edit", "Done", "Close", "Delete"], { timeout: 20_000 });
    await card.getByRole("button", { name: "Close", exact: true }).click();
    if (SHOTS) await card.screenshot({ path: `${SHOTS}/row-${width}.png` });
    // On a phone the actions have the line under the labels.
    for (const row of [width < 500 ? ".cmt-f .acts" : ".cmt-f", ".closebox-f"]) {
      const m = await card.locator(row).evaluate((el) => {
        const items = [...el.querySelectorAll("button, span")].map((b) => b.getBoundingClientRect());
        const box = el.getBoundingClientRect();
        return { lines: new Set(items.map((r) => Math.round((r.top + r.bottom) / 2 / 6))).size, out: items.some((r) => r.right > box.right + 1 || r.left < box.left - 1), wrapped: [...el.querySelectorAll("button, span")].some((b) => { const r = document.createRange(); r.selectNodeContents(b); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1; }), overlap: items.some((r, i) => i > 0 && r.left < items[i - 1].right - 0.5) };
      });
      expect(m, `${row} at ${width}`).toEqual({ lines: 1, out: false, wrapped: false, overlap: false });
    }
  }
});
