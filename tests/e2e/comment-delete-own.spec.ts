import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Deleting your own comment (phase215, decided directly 11 Dec 2026): a
// client, or someone on the team who isn't an Owner, deletes what they
// wrote, that alone: replies stay, under "Comment deleted". A review link's
// guest deletes theirs from the browser that posted it. A reply shows when
// it was made, as a comment does. Seeded through real sessions: who may
// delete keys on auth.uid().

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const session = async (email: string, password: string) => {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { c, userId: data.user!.id };
};

test("a client deletes their own comment, the team's reply staying under Comment deleted", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const client = await session(frank.clientEmail, frank.clientPassword);
  const { data: mine, error } = await client.c
    .from("comments")
    .insert({ creative_id: frank.creativeId, author_id: client.userId, body: "Client thought to take back", visibility: "public" })
    .select("id")
    .single();
  if (error) throw error;
  const staff = await session(frank.staffEmail, frank.staffPassword);
  const { data: reply } = await staff.c
    .from("comments")
    .insert({ creative_id: frank.creativeId, parent_id: mine!.id, author_id: staff.userId, body: "Team answer stays", visibility: "public" })
    .select("id")
    .single();

  // A client can't delete the team's reply, even by asking directly.
  const refused = await client.c.from("comments").update({ deleted_at: new Date().toISOString() }).eq("id", reply!.id).select("id");
  expect(refused.data ?? []).toHaveLength(0);

  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const card = page.locator(`#cmt-${mine!.id}`);
  // The reply shows when it was made.
  await expect(card.locator(".reply .reply-h time.cwhen")).toBeVisible({ timeout: 20_000 });
  // Delete on their own comment, none on the team's reply.
  await expect(card.getByRole("button", { name: "Delete reply" })).toHaveCount(0);
  await card.getByRole("button", { name: "Delete comment" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText('Its reply stays, under "Comment deleted"');
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();

  await expect(card.locator(".cmt-deleted")).toHaveText("Comment deleted");
  await expect(card).not.toContainText("Client thought to take back");
  await expect(card).toContainText("Team answer stays");
  const { data: rows } = await admin.from("comments").select("id, deleted_at").in("id", [mine!.id, reply!.id]);
  expect(rows!.find((r) => r.id === mine!.id)!.deleted_at).not.toBeNull();
  expect(rows!.find((r) => r.id === reply!.id)!.deleted_at).toBeNull();
});

test("someone on the team who isn't an Owner deletes their own comment, not a client's", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const ownId = await frank.insertCommentAsStaff("Team note to remove", "private");
  const client = await session(frank.clientEmail, frank.clientPassword);
  const { data: theirs } = await client.c
    .from("comments")
    .insert({ creative_id: frank.creativeId, author_id: client.userId, body: "Client words stay", visibility: "public" })
    .select("id")
    .single();

  // The fixture's staff is an Admin: not an Owner.
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(page.locator(`#cmt-${theirs!.id}`)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(`#cmt-${theirs!.id}`).getByRole("button", { name: "Delete comment" })).toHaveCount(0);
  await page.locator(`#cmt-${ownId}`).getByRole("button", { name: "Delete comment" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator(`#cmt-${ownId}`)).toHaveCount(0);
  expect((await admin.from("comments").select("deleted_at").eq("id", ownId).single()).data!.deleted_at).not.toBeNull();

  const staff = await session(frank.staffEmail, frank.staffPassword);
  const blocked = await staff.c.from("comments").update({ deleted_at: new Date().toISOString() }).eq("id", theirs!.id).select("id");
  expect(blocked.error?.message).toContain("Only its author or an Owner can delete a comment");
});

test("on a review link, a guest deletes their own comment from the same browser only", async ({ page, frank, browser }) => {
  test.setTimeout(90_000);
  await frank.createClientContact("Guest Viewer", "guest@example.invalid");
  const token = await frank.createSharedLink();
  await page.goto(`${APP_URL}/review/${token}`);
  await expect(page.getByPlaceholder("Add a comment…")).toBeVisible({ timeout: 15_000 });
  await page.locator("select").first().selectOption({ label: "Guest Viewer" });
  await page.getByPlaceholder("Add a comment…").fill("Guest words to delete");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  const card = page.locator(".cmt:not(.pending)", { hasText: "Guest words to delete" });
  await expect(card.getByRole("button", { name: "Delete comment" })).toBeVisible({ timeout: 15_000 });
  const { data: row } = await admin.from("comments").select("id").eq("creative_id", frank.creativeId).eq("body", "Guest words to delete").single();

  // Another browser sees it, with no Delete; a made-up key is refused.
  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(`${APP_URL}/review/${token}`);
  await expect(p2.locator(".cmt", { hasText: "Guest words to delete" })).toBeVisible({ timeout: 15_000 });
  await expect(p2.getByRole("button", { name: "Delete comment" })).toHaveCount(0);
  await other.close();
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: refused } = await anon.rpc("delete_shared_comment", { p_token: token, p_passcode: null, p_comment_id: row!.id, p_edit_key: "x".repeat(72) });
  expect(refused).toEqual({ status: "not_yours" });

  await card.getByRole("button", { name: "Delete comment" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator(".cmt", { hasText: "Guest words to delete" })).toHaveCount(0);
  await expect.poll(async () => (await admin.from("comments").select("deleted_at").eq("id", row!.id).single()).data!.deleted_at).not.toBeNull();
});
