import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// A post's final asset link (phase126, direct instruction): added in the
// Content tab, then a Final Asset button in the table's Creative column and under
// the post's version pickers, both reading Final Asset; the team's only.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const LINK = "https://drive.google.com/drive/folders/e2e-final-asset";

test("the team adds a final asset link; Final Asset shows in the table and on the post; removing it takes it away", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await admin.from("creatives").update({ scheduled_at: new Date().toISOString() }).eq("id", frank.creativeId);
  const saved = async () => (await admin.from("creative_asset_links").select("url").eq("creative_id", frank.creativeId).maybeSingle()).data?.url ?? null;

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(async () => {
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("tab", { name: "Content" }).click({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  const field = page.getByLabel("Link", { exact: true });
  const save = page.getByRole("button", { name: "Save Link" });
  // Not a link: said, and not saved.
  await field.fill("the drive folder");
  await expect(page.getByText("Paste the whole link, starting with https://")).toBeVisible();
  await expect(save).toBeDisabled();
  await field.fill(LINK);
  await save.click();
  await expect(page.getByText("Link saved.")).toBeVisible();
  await expect.poll(saved).toBe(LINK);
  // Saved, the link itself opens it, in a new tab; no pill in the tab.
  const savedLink = page.getByRole("dialog").getByRole("link", { name: LINK });
  await expect(savedLink).toHaveAttribute("href", LINK);
  await expect(savedLink).toHaveAttribute("target", "_blank");
  await expect(page.getByRole("dialog").getByRole("link", { name: "Final Asset" })).toHaveCount(0);
  await page.getByRole("button", { name: "Save and Close" }).click();

  // On the post, under the pickers.
  await expect(page.locator(".vselbar").getByRole("link", { name: "Final Asset" })).toHaveAttribute("href", LINK);
  // The button alone, no label beside it.
  await expect(page.locator(".vselbar .vsel-l", { hasText: "Final Asset" })).toHaveCount(0);
  // In the table's Creative column, opening in a new tab.
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const pill = page.locator("tr[data-row]").first().getByRole("link", { name: "Final Asset" });
  await expect(pill).toHaveAttribute("href", LINK, { timeout: 20_000 });
  await expect(pill).toHaveAttribute("target", "_blank");
  // In the project's Activity Log.
  await expect
    .poll(async () => (await admin.from("project_activity").select("detail").eq("creative_id", frank.creativeId)).data!.some((r) => JSON.stringify(r.detail).includes("Final Asset")))
    .toBe(true);

  // Emptied and saved: gone.
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(async () => {
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("tab", { name: "Content" }).click({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  await expect(field).toHaveValue(LINK);
  await field.fill("");
  await page.getByRole("button", { name: "Remove Link" }).click();
  await expect(page.getByText("Link removed.")).toBeVisible();
  await expect.poll(saved).toBeNull();
  await page.getByRole("button", { name: "Save and Close" }).click();
  await expect(page.getByRole("link", { name: "Final Asset" })).toHaveCount(0);
});

test("a client never sees the link, in Frank or the database", async ({ page, frank }) => {
  test.setTimeout(60_000);
  await admin.from("creatives").update({ scheduled_at: new Date().toISOString() }).eq("id", frank.creativeId);
  const { error } = await admin.from("creative_asset_links").insert({ creative_id: frank.creativeId, url: LINK });
  if (error) throw error;
  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(page.locator(".stage-h")).toBeVisible();
  await expect(page.getByRole("link", { name: "Final Asset" })).toHaveCount(0);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await expect(page.locator("tr[data-row]").first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("link", { name: "Final Asset" })).toHaveCount(0);
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  expect((await c.from("creative_asset_links").select("url").eq("creative_id", frank.creativeId)).data).toEqual([]);
});

// A video post's final thumbnail link (phase198, decided directly 7 Dec
// 2026): added after Final Asset in the Content tab, then Final Thumbnail
// under Final Asset in the table's Creative column, the two stacked after
// Update; the team's only. A post with no video has no field for it.
const THUMB = "https://drive.google.com/drive/folders/e2e-final-thumbnail";

test("a video post's Final Thumbnail: added in the Content tab, stacked under Final Asset after Update", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await admin.from("creatives").update({ scheduled_at: new Date().toISOString(), format: "ig_reel", formats: ["ig_reel"] }).eq("id", frank.creativeId);
  await admin.from("creative_asset_links").insert({ creative_id: frank.creativeId, url: LINK });
  const saved = async () => (await admin.from("creative_thumbnail_links").select("url").eq("creative_id", frank.creativeId).maybeSingle()).data?.url ?? null;

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(async () => {
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("tab", { name: "Content" }).click({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  const field = page.locator("#thumbLink");
  await expect(page.locator(".msection-h", { hasText: "Final Thumbnail" })).toBeVisible();
  await field.fill("not a link");
  await expect(page.getByText("Paste the whole link, starting with https://")).toBeVisible();
  await field.fill(THUMB);
  // Saved with the window's own Save, as Final Asset is.
  await page.getByRole("button", { name: "Save and Close" }).click();
  await expect.poll(saved).toBe(THUMB);
  // On the post, under Final Asset (direct instruction, 7 Dec 2026).
  const onPost = page.locator(".vselbar").getByRole("link", { name: "Final Thumbnail" });
  await expect(onPost).toHaveAttribute("href", THUMB);
  const pa = (await page.locator(".vselbar").getByRole("link", { name: "Final Asset" }).boundingBox())!;
  expect((await onPost.boundingBox())!.y).toBeGreaterThan(pa.y + pa.height - 1);
  await expect
    .poll(async () => (await admin.from("project_activity").select("detail").eq("creative_id", frank.creativeId)).data!.some((r) => JSON.stringify(r.detail).includes("Final Thumbnail")))
    .toBe(true);

  // The table: Update, then Final Asset and Final Thumbnail stacked under it.
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const row = page.locator("tr[data-row]").first();
  const asset = row.getByRole("link", { name: "Final Asset" });
  const thumb = row.getByRole("link", { name: "Final Thumbnail" });
  await expect(thumb).toHaveAttribute("href", THUMB, { timeout: 20_000 });
  await expect(thumb).toHaveAttribute("target", "_blank");
  const updateBtn = row.locator(".cc-after .tedit-btn, .artadds .tedit-btn").first();
  await expect(updateBtn).toBeVisible();
  const update = (await updateBtn.boundingBox())!;
  const a = (await asset.boundingBox())!;
  const t = (await thumb.boundingBox())!;
  expect(Math.abs(a.x - t.x)).toBeLessThan(2);
  expect(t.y).toBeGreaterThan(a.y + a.height - 1);
  expect(a.y).toBeGreaterThan(update.y + update.height - 1);

  // A client never sees it, in Frank or the database.
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  expect((await c.from("creative_thumbnail_links").select("url").eq("creative_id", frank.creativeId)).data).toEqual([]);
  expect((await c.from("creative_thumbnail_links").insert({ creative_id: frank.creativeId, url: THUMB })).error).not.toBeNull();

  // Emptied: gone from the table.
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(async () => {
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("tab", { name: "Content" }).click({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  await expect(field).toHaveValue(THUMB);
  await field.fill("");
  await page.locator(".field.btnrow", { has: page.getByRole("button", { name: "Remove Link" }) }).last().getByRole("button", { name: "Remove Link" }).click();
  await expect.poll(saved).toBeNull();
});

test("a post with no video has no Final Thumbnail field", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(async () => {
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("tab", { name: "Content" }).click({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  await expect(page.locator(".msection-h", { hasText: "Final Asset" })).toBeVisible();
  await expect(page.locator(".msection-h", { hasText: "Final Thumbnail" })).toHaveCount(0);
});
