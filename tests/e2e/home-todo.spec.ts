import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const signedIn = async (email: string, password: string) => {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
  return c;
};
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const idOf = async (email: string) => (await admin.from("users").select("id").eq("email", email).single()).data!.id as string;

// The day's work in order, by role (decided directly, 28 Dec 2026): the
// rules themselves are lib/todo.test.ts's.
test("To Do gives each person their next steps, most urgent first, and puts one off until tomorrow", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const [staffId, clientId] = await Promise.all([idOf(frank.staffEmail), idOf(frank.clientEmail)]);
  await admin.from("creatives").update({ team_user_ids: [] }).eq("id", frank.creativeId);
  const base = { project_id: frank.projectId, format: "ig_feed", formats: ["ig_feed"], created_by: staffId, team_user_ids: [staffId] };
  const { data: made, error } = await admin
    .from("creatives")
    .insert([
      { ...base, name: "Bare Post", stage: 2, scheduled_at: inDays(3) },
      { ...base, name: "Asked About", stage: 4, scheduled_at: inDays(2) },
      { ...base, name: "Long Gone", stage: 2, scheduled_at: inDays(-40) },
    ])
    .select("id, name");
  expect(error).toBeNull();
  const id = (name: string) => made!.find((c) => c.name === name)!.id as string;
  const client = await signedIn(frank.clientEmail, frank.clientPassword);
  const said = await client.from("comments").insert({ creative_id: id("Asked About"), author_id: clientId, body: "Can the logo be bigger?", visibility: "public" }).select("id").single();
  expect(said.error).toBeNull();
  const role = async (team_role: string | null) => expect((await admin.from("users").update({ team_role }).eq("id", staffId)).error).toBeNull();
  // The account is reused by other tests: its own role goes back after.
  const { data: before } = await admin.from("users").select("team_role").eq("id", staffId).single();
  await role("content");

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/home`);
  await page.getByRole("button", { name: "Mine" }).click();
  const todo = page.getByRole("region", { name: "To Do (Today)" });
  const held = page.getByRole("region", { name: "To Do (Hold)" });
  const steps = todo.locator(".home-todo b");
  // On their own, nobody else has the design role: both parts are theirs.
  await expect(steps).toHaveText(["Reply to the client", "Write the copy and add the artwork"], { timeout: 15_000 });
  await expect(todo.locator("li").first()).toContainText("They commented today");
  await expect(todo.locator("li a").first()).toHaveAttribute("href", `/creatives/${id("Asked About")}?comment=${said.data!.id}`);

  // On hold: in the block beside it, still there after a reload, and back when asked.
  await todo.getByRole("button", { name: /^Hold: Write the copy/ }).click();
  await expect(steps).toHaveText(["Reply to the client"]);
  await page.reload();
  await expect(steps).toHaveText(["Reply to the client"], { timeout: 15_000 });
  await expect(held.locator("li b")).toHaveText(["Write the copy and add the artwork"]);
  await held.getByRole("button", { name: /^Bring Back/ }).click();
  await expect(held).toContainText("Nothing on hold");
  await expect(steps).toHaveText(["Reply to the client", "Write the copy and add the artwork"]);

  // Long past its date, apart.
  await todo.getByRole("button", { name: /^Clear Up/ }).click();
  await expect(steps).toHaveText(["Move it, cancel it or mark it live"]);
  await expect(todo).toContainText("Long Gone");

  // Everyone's says who for.
  await page.getByRole("button", { name: "Everyone’s" }).click();
  await expect(todo.locator("li", { hasText: "Bare Post" })).toContainText(/ · for \w+/);

  // Done, it goes.
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  expect((await staff.from("comments").insert({ creative_id: id("Asked About"), author_id: staffId, body: "Yes, done", visibility: "public", parent_id: said.data!.id })).error).toBeNull();
  await page.reload();
  await expect(todo.locator("li", { hasText: "Bare Post" })).toBeVisible({ timeout: 15_000 });
  await expect(todo).not.toContainText("Reply to the client");

  // A person's own: only for a post they can see, never a client's or for someone else.
  const row = { creative_id: id("Bare Post"), kind: "content", until: inDays(1) };
  expect((await client.from("todo_put_off").insert({ ...row, user_id: clientId })).error).not.toBeNull();
  expect((await staff.from("todo_put_off").insert({ ...row, user_id: clientId })).error).not.toBeNull();
  expect((await staff.from("todo_put_off").insert({ ...row, user_id: staffId })).error).toBeNull();
  expect((await client.from("todo_put_off").select("creative_id")).data).toEqual([]);
  expect((await admin.from("todo_put_off").select("agency_id").eq("user_id", staffId)).data).toEqual([{ agency_id: frank.agencyId }]);
  await role(before!.team_role as string | null);
});
