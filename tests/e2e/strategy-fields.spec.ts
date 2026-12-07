import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Workspace Settings → Knowledge → Strategy Fields (phase197, decided
// directly 7 Dec 2026): fields of the workspace's own on every client's
// monthly Strategy, after Objective to Notes, added, renamed, reordered and
// removed by Owners and Admins. Each month's boxes twice their old height
// (direct instruction).
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const signIn = async (email: string, password: string) => {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email, password });
  return c;
};

test("an Admin adds fields of their own, and every client's months have them", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/knowledge/strategy-fields`);
  const own = page.getByRole("group", { name: "Your fields" });
  await expect(own.getByText("None yet")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("group", { name: "Every month has" }).locator(".ps-label")).toHaveText([
    "Objective", "Key messages", "Themes and campaigns", "Offers and promotions", "Key dates", "Notes",
  ]);

  // Two added, the second moved up, one renamed; a name already taken is said plainly.
  const addField = async (name: string, example: string) => {
    await own.getByRole("button", { name: "Add Field" }).click();
    await page.getByLabel("New field's name").fill(name);
    await page.getByLabel("New field's example").fill(example);
    await page.getByLabel("New field's example").press("Enter");
  };
  await addField("Hashtags", "The month's tags.");
  await expect(page.getByLabel("Name of Hashtags")).toBeVisible();
  await addField("Audience", "Who this month speaks to.");
  await expect(page.getByLabel("Name of Audience")).toBeVisible();
  await page.getByRole("button", { name: "Move Audience up" }).click();
  const names = () => own.locator("input.ps-name").evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  await expect.poll(names).toEqual(["Audience", "Hashtags"]);
  await page.getByLabel("Name of Audience").fill("Who it's for");
  await page.getByLabel("Name of Audience").press("Enter");
  await expect.poll(names).toEqual(["Who it's for", "Hashtags"]);
  // It says it's saved (direct instruction, 7 Dec 2026).
  await expect(own.locator(".sfield-row", { has: page.getByLabel("Name of Who it's for") }).locator(".saved-tick")).toHaveText("Saved");
  await addField("hashtags", "");
  await expect(page.locator(".autherr")).toHaveText("There's already a field with that name.");
  await page.getByLabel("New field's name").press("Escape");

  // A client's month: the six, then the workspace's own, each box twice its old height.
  await page.goto(`${APP_URL}/clients/${frank.clientId}/settings/strategy`);
  await expect(page.getByText("No months yet")).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("Add Month").selectOption({ index: 1 });
  const month = page.locator(".strat", { hasText: "This month" });
  await expect(month.getByLabel("Hashtags")).toBeVisible({ timeout: 20_000 });
  expect(await month.locator(".field > span").allTextContents()).toEqual([
    "Objective", "Key messages", "Themes and campaigns", "Offers and promotions", "Key dates", "Notes", "Who it's for", "Hashtags",
  ]);
  await expect(month.getByLabel("Hashtags")).toHaveAttribute("placeholder", "The month's tags.");
  for (const box of await month.locator("textarea").all()) expect((await box.boundingBox())!.height).toBeGreaterThanOrEqual(107);
  await month.getByLabel("Objective").fill("Launch the new range");
  await month.getByLabel("Hashtags").fill("#nofluff #launch");
  await month.getByRole("button", { name: /^Save / }).click();
  await expect(month.getByRole("button", { name: "Saved" })).toBeVisible({ timeout: 15_000 });
  await expect(month).toContainText("2 of 8 filled");

  // What Frank reads for the month: the field by its name, through a real session.
  const staff = await signIn(frank.staffEmail, frank.staffPassword);
  const read = async () =>
    (await staff.from("client_monthly_strategies").select("objective, extra_fields").eq("client_id", frank.clientId).single()).data as {
      objective: string;
      extra_fields: { label: string; value: string }[];
    };
  const row = await read();
  expect(row.objective).toBe("Launch the new range");
  expect(row.extra_fields.map((f) => [f.label, f.value])).toEqual([["Hashtags", "#nofluff #launch"]]);

  // Removed: off the month, and no longer read.
  await page.goto(`${APP_URL}/settings/knowledge/strategy-fields`);
  await page.getByRole("button", { name: "Remove Hashtags" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect.poll(names).toEqual(["Who it's for"]);
  expect((await read()).extra_fields).toEqual([]);
  await page.goto(`${APP_URL}/clients/${frank.clientId}/settings/strategy`);
  const again = page.locator(".strat", { hasText: "This month" });
  await expect(again.getByLabel("Who it's for")).toBeVisible({ timeout: 20_000 });
  await expect(again.getByLabel("Hashtags")).toHaveCount(0);
  await expect(again).toContainText("1 of 7 filled");
});

test("only Owners and Admins change the Strategy fields; the team and clients read them", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const { data: made } = await admin.from("strategy_fields").insert({ agency_id: frank.agencyId, label: "Hashtags" }).select("id").single();
  const id = made!.id as string;

  const client = await signIn(frank.clientEmail, frank.clientPassword);
  expect(((await client.from("strategy_fields").select("id")).data ?? []).length).toBe(1);
  expect((await client.from("strategy_fields").update({ label: "Hacked" }).eq("id", id).select("id")).data ?? []).toHaveLength(0);
  expect((await client.from("strategy_fields").delete().eq("id", id).select("id")).data ?? []).toHaveLength(0);
  expect((await client.from("strategy_fields").insert({ agency_id: frank.agencyId, label: "Sneaky" })).error).not.toBeNull();

  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("memberships").update({ role: "user" }).eq("agency_id", frank.agencyId).eq("user_id", staffId);
  try {
    const user = await signIn(frank.staffEmail, frank.staffPassword);
    expect(((await user.from("strategy_fields").select("id")).data ?? []).length).toBe(1);
    expect((await user.from("strategy_fields").update({ label: "Hacked" }).eq("id", id).select("id")).data ?? []).toHaveLength(0);
    await frank.loginAsStaff(page);
    await page.goto(`${APP_URL}/settings/knowledge/strategy-fields`);
    await expect(page.getByText("Only Owners and Admins can change these.")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("group", { name: "Your fields" }).locator(".ps-label")).toHaveText(["Hashtags"]);
    await expect(page.getByRole("button", { name: "Add Field" })).toHaveCount(0);
  } finally {
    await admin.from("memberships").update({ role: "admin" }).eq("agency_id", frank.agencyId).eq("user_id", staffId);
  }
  expect((await admin.from("strategy_fields").select("label").eq("id", id).single()).data!.label).toBe("Hashtags");
});
