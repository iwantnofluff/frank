import { test, expect } from "./fixtures";

// Regression coverage for CommentCard's Resolve/Reopen gate: verified
// empirically against real authenticated sessions that comments_update_own
// (supabase/seed.sql) allows author_id = auth.uid() OR is_agency_staff —
// authorship, not role — so a client resolving their own thread succeeds
// at the database layer even though they aren't staff. The UI condition
// is isStaff || thread.author_id === currentUserId, matching that exactly
// (and matching the prototype, which only gates Make Public/Private
// behind MODE==="client", not Resolve/Reopen).

test("a client can resolve and reopen a thread they authored", async ({ page, frank }) => {
  await frank.loginAsClient(page);
  await page.goto(`/creatives/${frank.creativeId}`);
  await page.waitForSelector(".composer textarea");

  await page.fill(".composer textarea", "Client's own thread for the resolve test");
  await page.click(".composer button:has-text('Post')");

  const card = page.locator(".cmt", { hasText: "Client's own thread for the resolve test" });
  await expect(card).toBeVisible();
  await expect(card).not.toHaveClass(/resolved/);

  await card.locator("button:has-text('Done')").click();
  await expect(card).toHaveClass(/resolved/);
  // Resolved: Reopen alone (direct instruction), in ink and not faded,
  // blue on hover; the words faded behind it.
  await expect(card.locator(".cmt-f .acts button")).toHaveText(["Reopen"]);
  // Who marked it, and still once the save has come back.
  await expect(card.locator(".cmt-f .cmt-closed")).toHaveText(/^Done by \S.*, just now$/);
  await page.waitForTimeout(1200);
  await expect(card.locator(".cmt-f .cmt-closed")).toHaveText(/^Done by \S.*, just now$/);
  const reopen = card.getByRole("button", { name: "Reopen" });
  const look = () =>
    reopen.evaluate((el) => {
      let o = 1;
      for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
      return { color: getComputedStyle(el).color, opacity: o };
    });
  const ink = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("span"));
    probe.style.color = "var(--ink)";
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  });
  // Away from it: Resolve was clicked where Reopen now sits.
  await page.mouse.move(0, 0);
  // Once the card has finished arriving (it fades in).
  await expect.poll(look).toEqual({ color: ink, opacity: 1 });
  const atRest = await look();
  expect(await card.locator(".cbody").evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(1);
  await reopen.hover();
  await expect.poll(async () => (await look()).color).not.toBe(atRest.color);

  await reopen.click();
  await expect(card).not.toHaveClass(/resolved/);
});

test("a client cannot resolve a thread someone else authored", async ({ page, frank }) => {
  await frank.insertCommentAsStaff("Staff's own thread, not the client's", "public");

  await frank.loginAsClient(page);
  await page.goto(`/creatives/${frank.creativeId}`);

  const card = page.locator(".cmt", { hasText: "Staff's own thread, not the client's" });
  await expect(card).toBeVisible();
  await expect(card.locator("button:has-text('Done')")).toHaveCount(0);
  await expect(card.locator("button:has-text('Reopen')")).toHaveCount(0);
});

test("a reply's Edit and Delete sit at its right, and go while its thread is resolved", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/creatives/${frank.creativeId}`);
  await page.fill(".composer textarea", "A thread with a reply");
  await page.locator("aside.cmts > .composer").getByRole("button", { name: "Post" }).click();
  const card = page.locator(".cmt", { hasText: "A thread with a reply" });
  await expect(card).not.toHaveClass(/pending/);
  await card.getByRole("button", { name: "Reply" }).click();
  await card.locator(".replybox textarea").fill("The reply");
  await card.locator(".replybox").getByRole("button", { name: "Reply" }).click();
  const reply = card.locator(".reply", { hasText: "The reply" });
  const acts = reply.locator(".reply-acts");
  // Edit and Delete, their own (phase215), at the reply's right.
  await expect(acts.getByRole("button")).toHaveText(["Edit", "Delete"]);
  const r = (await reply.boundingBox())!;
  const del = (await acts.getByRole("button", { name: "Delete reply" }).boundingBox())!;
  expect(r.x + r.width - (del.x + del.width)).toBeLessThan(4);

  // Resolved: none on its replies; Reopen brings them back.
  await card.getByRole("button", { name: "Done" }).click();
  await expect(card).toHaveClass(/resolved/);
  await expect(reply.getByRole("button")).toHaveCount(0);
  await card.getByRole("button", { name: "Reopen" }).click();
  await expect(acts.getByRole("button")).toHaveText(["Edit", "Delete"]);
});

// A reply's box closes without replying (direct instruction, 16 Dec 2026):
// Cancel beside Reply, or Escape in it.
test("a reply's box closes with Cancel or Escape, nothing sent", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/creatives/${frank.creativeId}`);
  await page.fill(".composer textarea", "A thread to not reply to");
  await page.locator("aside.cmts > .composer").getByRole("button", { name: "Post" }).click();
  const card = page.locator(".cmt", { hasText: "A thread to not reply to" });
  await expect(card).not.toHaveClass(/pending/);

  await card.getByRole("button", { name: "Reply" }).click();
  await card.locator(".replybox textarea").fill("Never mind");
  const box = card.locator(".replybox");
  await expect(box.getByRole("button")).toContainText(["Reply", "Cancel"]);
  await box.getByRole("button", { name: "Cancel" }).click();
  await expect(box).toHaveCount(0);

  await card.getByRole("button", { name: "Reply" }).click();
  await card.locator(".replybox textarea").press("Escape");
  await expect(card.locator(".replybox")).toHaveCount(0);
  await expect(card.locator(".reply")).toHaveCount(0);
});

// More than one reply: the latest shown, the rest behind "N more replies"
// (direct instruction, 17 Dec 2026); one reply, as it was.
test("a thread's earlier replies fold behind 'more replies'", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const { createClient } = await import("@supabase/supabase-js");
  const staff = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await staff.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const me = (await staff.auth.getUser()).data.user!.id;
  const thread = async (body: string, replies: string[]) => {
    const { data: c } = await staff.from("comments").insert({ creative_id: frank.creativeId, author_id: me, body, visibility: "public" }).select("id").single();
    for (const r of replies) await staff.from("comments").insert({ creative_id: frank.creativeId, author_id: me, parent_id: c!.id, body: r, visibility: "public" });
  };
  await thread("A busy thread", ["First reply", "Second reply", "Third reply"]);
  await thread("A quiet thread", ["Only reply"]);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/creatives/${frank.creativeId}`);

  const busy = page.locator(".cmt", { hasText: "A busy thread" });
  await expect(busy.locator(".reply")).toHaveText([/Third reply/], { timeout: 20_000 });
  const more = busy.getByRole("button", { name: "2 more replies" });
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await more.click();
  await expect(busy.locator(".reply")).toHaveText([/First reply/, /Second reply/, /Third reply/]);
  await busy.getByRole("button", { name: "Hide earlier replies" }).click();
  await expect(busy.locator(".reply")).toHaveCount(1);

  const quiet = page.locator(".cmt", { hasText: "A quiet thread" });
  await expect(quiet.locator(".reply")).toHaveText([/Only reply/]);
  await expect(quiet.locator(".more-replies")).toHaveCount(0);
});
