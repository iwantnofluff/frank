import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Ask Frank's conversations (phase204, decided directly 7 Dec 2026): kept
// on your account until you delete them, reopened, renamed, deleted, and a
// new one started. Yours alone. Answers are stubbed (a live AI answer is
// never asserted on); the conversations are seeded through real sessions.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const signIn = async (email: string, password: string) => {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email, password });
  return c;
};
async function seed(c: SupabaseClient, agencyId: string, title: string, turns: [string, string][], at: string) {
  const { data, error } = await c.from("ask_conversations").insert({ agency_id: agencyId, title, updated_at: at }).select("id").single();
  if (error) throw error;
  for (const [q, a] of turns) {
    const { error: e } = await c.from("ask_messages").insert([
      { conversation_id: data.id, role: "user", body: q, counted: false },
      { conversation_id: data.id, role: "frank", body: a, counted: false },
    ]);
    if (e) throw e;
  }
  return data.id as string;
}

test("conversations are listed, reopened, carried on, renamed, started new and deleted", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staff = await signIn(frank.staffEmail, frank.staffPassword);
  const older = await seed(staff, frank.agencyId, "Inviting people", [["How do I invite a teammate?", "Open Team, then Invite."]], "2026-12-01T10:00:00Z");
  const newer = await seed(staff, frank.agencyId, "Posts waiting", [["How many posts are waiting?", "Two."]], new Date().toISOString());
  const asked: { conversationId?: string }[] = [];
  await page.route("**/api/ai/ask-frank", async (route) => {
    asked.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: "application/x-ndjson", body: JSON.stringify({ type: "done", text: "Stubbed answer." }) + "\n" });
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.getByRole("button", { name: "Ask Frank", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Ask Frank" });
  const list = panel.getByRole("list", { name: "Your conversations" });
  // Newest first.
  await expect(list.locator(".ask-convo-open b")).toHaveText(["Posts waiting", "Inviting people"], { timeout: 20_000 });
  // Each with its day and time (direct instruction, 8 Dec 2026).
  await expect(list.locator(".ask-convo-open", { hasText: "Inviting people" }).locator("span")).toHaveText(/^1 Dec( 2026)?, \d{2}:\d{2}( [AP]M)?$/i);

  // Reopened: its questions and answers, and carried on in it.
  await list.locator(".ask-convo-open", { hasText: "Inviting people" }).click();
  await expect(panel.locator(".ask-convo-h .help-title")).toHaveText("Inviting people");
  await expect(panel.locator(".ask-q")).toHaveText(["How do I invite a teammate?"]);
  await expect(panel.locator(".ask-a").first()).toContainText("Open Team, then Invite.");
  await panel.getByLabel("Ask Frank anything").fill("And remove one?");
  await panel.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(panel.locator(".ask-a").nth(1)).toContainText("Stubbed answer.");
  expect(asked.at(-1)?.conversationId).toBe(older);

  // Renamed in place.
  await panel.getByRole("button", { name: "Conversation options" }).click();
  await page.locator(".colpop .cpr", { hasText: "Rename" }).click();
  await panel.getByLabel("New name for this conversation").fill("Team questions");
  await panel.getByLabel("New name for this conversation").press("Enter");
  await expect(panel.locator(".ask-convo-h .help-title")).toHaveText("Team questions");
  await expect.poll(async () => (await admin.from("ask_conversations").select("title").eq("id", older).single()).data?.title).toBe("Team questions");

  // A new one: empty, and its first question starts a conversation.
  await panel.getByRole("button", { name: "New Conversation" }).click();
  await expect(panel.locator(".ask-convo-h .help-title")).toHaveText("New Conversation");
  await expect(panel.locator(".ask-q")).toHaveCount(0);
  await panel.getByLabel("Ask Frank anything").fill("Something new");
  await panel.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(panel.locator(".ask-a")).toContainText("Stubbed answer.");
  expect(asked.at(-1)?.conversationId).toBeUndefined();

  // Deleted from the list, asked first: gone for good.
  await panel.getByRole("button", { name: "Back" }).click();
  await list.getByRole("button", { name: "Options for Posts waiting" }).click();
  await page.locator(".colpop .cpr", { hasText: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(list.locator(".ask-convo-open b")).toHaveText(["Team questions"]);
  expect((await admin.from("ask_conversations").select("id").eq("id", newer)).data).toEqual([]);
  expect((await admin.from("ask_messages").select("id").eq("conversation_id", newer)).data).toEqual([]);
});

test("a conversation is its owner's alone, Owners included", async ({ page, frank }) => {
  const staff = await signIn(frank.staffEmail, frank.staffPassword);
  const id = await seed(staff, frank.agencyId, "Mine", [["A private question", "A private answer"]], new Date().toISOString());

  // A teammate made an Owner reads none of it, and can't change it.
  const email = `e2e-askconv-${Date.now()}@example.invalid`;
  const password = "Passw0rd!x9";
  const { data: u } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  await admin.from("users").insert({ id: u.user!.id, email, name: "Other Owner" });
  await admin.from("memberships").insert({ agency_id: frank.agencyId, user_id: u.user!.id, role: "owner", accepted_at: new Date().toISOString() });
  try {
    const owner = await signIn(email, password);
    expect((await owner.from("ask_conversations").select("id")).data).toEqual([]);
    expect((await owner.from("ask_messages").select("id")).data).toEqual([]);
    expect((await owner.from("ask_conversations").update({ title: "Hacked" }).eq("id", id).select("id")).data).toEqual([]);
    expect((await owner.from("ask_conversations").delete().eq("id", id).select("id")).data).toEqual([]);
    expect((await owner.from("ask_messages").insert({ conversation_id: id, role: "user", body: "Sneaky", counted: false })).error).not.toBeNull();
  } finally {
    await admin.from("memberships").delete().eq("user_id", u.user!.id);
    await admin.from("users").delete().eq("id", u.user!.id);
    await admin.auth.admin.deleteUser(u.user!.id);
  }
  // A client's own person neither.
  const client = await signIn(frank.clientEmail, frank.clientPassword);
  expect((await client.from("ask_conversations").select("id")).data).toEqual([]);
  // Through the route: someone else's conversation isn't carried on.
  await frank.loginAsClient(page);
  const res = await page.request.post(`${APP_URL}/api/ai/ask-frank`, { data: { agencyId: frank.agencyId, question: "Hello?", conversationId: id } });
  expect(res.status()).toBe(404);
  expect((await admin.from("ask_messages").select("id").eq("conversation_id", id)).data).toHaveLength(2);
});
