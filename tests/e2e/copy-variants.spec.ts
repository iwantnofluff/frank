import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// A Meta ad's caption and headline variants (decided directly, 11 Dec
// 2026): Caption A–C and Headline A–E, A being its Primary Text and
// Headline. In the post's window, the table (Paid Campaign's columns) and
// the phone: picked in Versions on the post's page, under the phone on a
// review link. The
// copy is seeded (saving it in the window proofreads it with Frank).
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Every field, as the fixture's own keeps the caption alone.
async function seedCopy(creativeId: string, staffEmail: string, fields: Record<string, string>) {
  const staffId = (await admin.from("users").select("id").eq("email", staffEmail).single()).data!.id;
  const { error } = await admin.from("copy_versions").insert({ creative_id: creativeId, version_no: 1, source: "in_app_edit", created_by: staffId, fields });
  if (error) throw error;
}

const FIELDS = {
  primary: "Caption A, the first ask.",
  primary_b: "Caption B, a softer ask.",
  headline: "Headline A",
  headline_c: "Headline C here",
  cta: "Shop now",
};

test("a Meta ad's variants: in its window, in the phone with pickers, and on a review link", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("creatives").update({ format: "meta_feed", formats: ["meta_feed"] }).eq("id", frank.creativeId);
  await seedCopy(frank.creativeId, frank.staffEmail, FIELDS);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);

  // The phone shows A; Versions offers only the variants written, as
  // Caption and Headline after Copy (direct instruction, 11 Dec 2026), and
  // nothing's left under the phone.
  const phone = page.locator(".phoneframe");
  await expect(phone).toContainText("Caption A, the first ask.", { timeout: 20_000 });
  await expect(phone).toContainText("Headline A");
  await expect(page.getByRole("group", { name: "Caption shown" })).toHaveCount(0);
  await page.getByRole("button", { name: "Versions" }).click();
  const menu = page.getByRole("dialog", { name: "Versions" });
  await expect(menu.locator(".vsel label")).toHaveText(["Creative", "Copy", "Caption", "Headline"]);
  await expect(menu.locator("#vCaption option")).toHaveText(["A", "B"]);
  await expect(menu.locator("#vHeadline option")).toHaveText(["A", "C"]);
  await menu.locator("#vCaption").selectOption({ label: "B" });
  await menu.locator("#vHeadline").selectOption({ label: "C" });
  await expect(phone).toContainText("Caption B, a softer ask.");
  await expect(phone).toContainText("Headline C here");
  await expect(phone).not.toContainText("Caption A, the first ask.");
  await page.keyboard.press("Escape");

  // Its window: Caption A–C and Headline A–E, as written.
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("tab", { name: "Content" }).click();
  await expect(page.locator(".modal [data-copy-field] > label")).toHaveText([
    "Caption A", "Caption B", "Caption C", "Headline A", "Headline B", "Headline C", "Headline D", "Headline E", "Description", "Call to Action",
  ]);
  await expect(page.locator('.modal [data-copy-field="primary_b"] textarea')).toHaveValue("Caption B, a softer ask.");
  await expect(page.locator('.modal [data-copy-field="headline_c"] input')).toHaveValue("Headline C here");

  // A review link, with no Versions: the pickers under the phone.
  const token = await frank.createSharedLink();
  await page.goto(`${APP_URL}/review/${token}`);
  await expect(page.getByRole("group", { name: "Caption shown" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Caption B" }).click();
  await expect(page.locator(".phoneframe")).toContainText("Caption B, a softer ask.");
});

test("any other post: no pickers, and the variants' place in its window greyed", async ({ page, frank }) => {
  await admin.from("creatives").update({ format: "ig_feed", formats: ["ig_feed"] }).eq("id", frank.creativeId);
  await frank.createCopyVersion(frank.creativeId, 1, { caption: "Just a caption." });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(page.locator(".phoneframe")).toContainText("Just a caption.", { timeout: 20_000 });
  await expect(page.getByRole("group", { name: "Caption shown" })).toHaveCount(0);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("tab", { name: "Content" }).click();
  const greyed = page.locator(".modal .field.unused", { hasText: "Caption A–C, Headline A–E" });
  await expect(greyed).toContainText("For Meta ads.");
});

test("a Paid Campaign's table has a column per variant, an empty one opening the window at its field", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  await page.waitForSelector(".clients, .empty");
  await page.click('button:has-text("New Project")');
  await page.click('.kopt:has-text("Content Planner")');
  await page.fill("#newName", "Variant Columns");
  await page.locator("#newType").selectOption({ label: "Paid Campaign" });
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await page.waitForURL(/\/projects\/.+/);
  const projectId = page.url().match(/projects\/([^/?]+)/)![1];
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: post } = await admin
    .from("creatives")
    .insert({ project_id: projectId, name: "Ad one", format: "meta_feed", formats: ["meta_feed"], stage: 2, scheduled_at: new Date().toISOString(), created_by: staffId })
    .select("id")
    .single();
  await seedCopy(post!.id, frank.staffEmail, FIELDS);
  await page.reload();
  const col = async (key: string) => {
    const i = await page.locator(".tbl thead th[data-col-key]").evaluateAll((ths, k) => ths.findIndex((t) => t.getAttribute("data-col-key") === k), key);
    return page.locator(".tbl tbody tr").filter({ hasText: "Ad one" }).locator("td").nth(i + 1);
  };
  await expect(page.locator(".tbl thead")).toBeVisible({ timeout: 20_000 });
  await expect(await col("captionB")).toContainText("Caption B, a softer ask.");
  await expect(await col("headlineC")).toContainText("Headline C here");
  await (await col("captionC")).getByRole("button", { name: "Add Caption C" }).click();
  await expect(page.locator('.modal [data-copy-field="primary_c"] textarea')).toBeFocused({ timeout: 10_000 });
});
