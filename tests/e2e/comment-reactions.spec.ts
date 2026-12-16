import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect } from "./fixtures";

// Thumbs up and down on comments and replies (phase223, direct
// instruction, 16 Dec 2026): under the words at the left, each with how
// many, who on hover. Anyone who can see a comment gives one, up or down
// (decided directly: not both); the same again takes it back. Guests on a
// review link too, as the contact they picked (decided directly).

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const signedIn = async (email: string, password: string) => {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email, password });
  return c;
};
const reactions = async (commentId: string) =>
  (await admin.from("comment_reactions").select("user_id, guest_name, guest_email, kind").eq("comment_id", commentId)).data ?? [];

// A comment and a reply, in the staff member's name, through their own
// session so the database treats them as the team's.
async function seed(staff: SupabaseClient, creativeId: string, visibility: "public" | "private" = "public") {
  const { data: me } = await staff.auth.getUser();
  const { data: c, error } = await staff
    .from("comments")
    .insert({ creative_id: creativeId, author_id: me.user!.id, body: `A ${visibility} thought`, visibility })
    .select("id, visibility")
    .single();
  if (error) throw error;
  expect(c!.visibility).toBe(visibility);
  const { data: r, error: re } = await staff
    .from("comments")
    .insert({ creative_id: creativeId, author_id: me.user!.id, parent_id: c!.id, body: "A reply", visibility })
    .select("id")
    .single();
  if (re) throw re;
  return { comment: c!.id as string, reply: r!.id as string };
}

test("the team and the client give thumbs on the post's page; again takes it back; the other moves it", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  const { comment, reply } = await seed(staff, frank.creativeId);
  const staffId = (await staff.auth.getUser()).data.user!.id;

  await frank.loginAsStaff(page);
  await page.goto(`/creatives/${frank.creativeId}`);
  const card = page.locator(".cmt", { hasText: "A public thought" });
  const thread = card.locator(".rx").first();
  await expect(thread).toBeVisible({ timeout: 20_000 });
  const up = thread.getByRole("button", { name: /^Thumbs up/ });
  const down = thread.getByRole("button", { name: /^Thumbs down/ });

  await up.click();
  await expect(up).toHaveAttribute("aria-pressed", "true");
  await expect(up).toHaveAccessibleName("Thumbs up, 1: E2E Staff");
  await expect.poll(() => reactions(comment)).toEqual([{ user_id: staffId, guest_name: null, guest_email: null, kind: "up" }]);
  // Who, on hover: a black label above it.
  await up.hover();
  await expect(up).toHaveAttribute("data-who", "E2E Staff");
  expect(await up.evaluate((b) => getComputedStyle(b, "::after").visibility)).toBe("visible");

  // The other moves it; the same again takes it back.
  await down.click();
  await expect(down).toHaveAttribute("aria-pressed", "true");
  await expect(up).toHaveAttribute("aria-pressed", "false");
  await expect.poll(async () => (await reactions(comment)).map((r) => r.kind)).toEqual(["down"]);
  await down.click();
  await expect(down).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => reactions(comment)).toEqual([]);

  // A reply has its own.
  const replyBar = card.locator(".reply .rx");
  await replyBar.getByRole("button", { name: /^Thumbs up/ }).click();
  await expect.poll(async () => (await reactions(reply)).map((r) => r.kind)).toEqual(["up"]);

  // The client, signed in, sees the team's and adds theirs.
  await page.context().clearCookies();
  await frank.loginAsClient(page);
  await page.goto(`/creatives/${frank.creativeId}`);
  const clientReply = page.locator(".cmt", { hasText: "A public thought" }).locator(".reply .rx").getByRole("button", { name: /^Thumbs up/ });
  await expect(clientReply).toHaveAccessibleName("Thumbs up, 1: E2E Staff", { timeout: 20_000 });
  await clientReply.click();
  await expect(clientReply).toHaveAccessibleName(/^Thumbs up, 2: E2E Staff and /);
  await expect.poll(async () => (await reactions(reply)).length).toBe(2);
});

test("a Private comment's thumbs are the team's only", async ({ frank }) => {
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  const { comment } = await seed(staff, frank.creativeId, "private");
  expect((await staff.rpc("toggle_comment_reaction", { p_comment_id: comment, p_kind: "up" })).error).toBeNull();

  const client = await signedIn(frank.clientEmail, frank.clientPassword);
  const { error } = await client.rpc("toggle_comment_reaction", { p_comment_id: comment, p_kind: "up" });
  expect(error?.message).toContain("You can't react to this comment");
  // And can't read the team's.
  const { data } = await client.from("comment_reactions").select("id").eq("comment_id", comment);
  expect(data).toEqual([]);
  expect(await reactions(comment)).toHaveLength(1);
});

test("a guest on a review link gives thumbs as the contact they picked; nobody off the list can", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  const { comment } = await seed(staff, frank.creativeId);
  await staff.rpc("toggle_comment_reaction", { p_comment_id: comment, p_kind: "up" });
  await frank.createClientContact("Priya Client", "priya@example.com");
  const token = await frank.createSharedLink();

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/review/${token}`);
  const bar = page.locator(".dk-cmts .rx, .dk-comments .rx, .rx").first();
  const up = bar.getByRole("button", { name: /^Thumbs up/ });
  await expect(up).toHaveAccessibleName("Thumbs up, 1: E2E Staff", { timeout: 20_000 });
  // Before picking a name: who's given them, and how to join in.
  await expect(up).toHaveAttribute("aria-disabled", "true");
  await expect(bar.getByRole("button", { name: /^Thumbs down/ })).toHaveAttribute("data-who", "Pick who you are in the comment box to react");

  await page.locator("select").first().selectOption({ label: "Priya Client" });
  await up.click();
  await expect(up).toHaveAttribute("aria-pressed", "true");
  await expect(up).toHaveAccessibleName("Thumbs up, 2: E2E Staff and Priya Client");
  await expect.poll(async () => (await reactions(comment)).filter((r) => r.guest_email)).toEqual([
    { user_id: null, guest_name: "Priya Client", guest_email: "priya@example.com", kind: "up" },
  ]);
  // Remembered, as after posting; again takes it back.
  await page.reload();
  await expect(up).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });
  await up.click();
  await expect.poll(async () => (await reactions(comment)).filter((r) => r.guest_email)).toEqual([]);

  // The team sees a guest's on the post's page by their name.
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const ok = await anon.rpc("toggle_shared_comment_reaction", { p_token: token, p_passcode: null, p_comment_id: comment, p_kind: "down", p_guest_email: "PRIYA@example.com" });
  expect(ok.data).toEqual({ status: "ok", kind: "down" });
  const off = await anon.rpc("toggle_shared_comment_reaction", { p_token: token, p_passcode: null, p_comment_id: comment, p_kind: "up", p_guest_email: "someone@else.com" });
  expect(off.data).toEqual({ status: "not_on_client" });
  const { data: privateOne } = await staff
    .from("comments")
    .insert({ creative_id: frank.creativeId, author_id: (await staff.auth.getUser()).data.user!.id, body: "Team only", visibility: "private" })
    .select("id")
    .single();
  const hidden = await anon.rpc("toggle_shared_comment_reaction", { p_token: token, p_passcode: null, p_comment_id: privateOne!.id, p_kind: "up", p_guest_email: "priya@example.com" });
  expect(hidden.data).toEqual({ status: "not_allowed" });

  await frank.loginAsStaff(page);
  await page.goto(`/creatives/${frank.creativeId}`);
  const down = page.locator(".cmt", { hasText: "A public thought" }).locator(".rx").first().getByRole("button", { name: /^Thumbs down/ });
  await expect(down).toHaveAccessibleName("Thumbs down, 1: Priya Client", { timeout: 20_000 });
});
