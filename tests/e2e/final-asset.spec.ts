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

// With no link saved, Final Thumbnail downloads the latest thumbnail in
// Frank, a still picked from the video included (decided directly, 7 Dec
// 2026); a link saved goes first.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEklEQVR4nGP4z8CAB+GTG8HSALfKY52fTcuYAAAAAElFTkSuQmCC",
  "base64",
);

test("with no link, Final Thumbnail downloads Frank's own latest thumbnail", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  await admin.from("creatives").update({ scheduled_at: new Date().toISOString(), format: "ig_reel", formats: ["ig_reel"] }).eq("id", frank.creativeId);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  for (const [n, name] of [[1, "frame-old.png"], [2, "frame-at-0-02.png"]] as const) {
    const key = `${frank.agencyId}/${frank.creativeId}/thumb-${n}.png`;
    await admin.storage.from("assets").upload(key, PNG, { contentType: "image/png", upsert: true });
    const { data: asset } = await admin
      .from("assets")
      .insert({ agency_id: frank.agencyId, storage_key: key, filename: name, mime_type: "image/png", bytes: PNG.length, created_by: staffId })
      .select("id")
      .single();
    await admin.from("thumbnail_versions").insert({ creative_id: frank.creativeId, version_no: n, asset_id: asset!.id, created_by: staffId });
  }

  await frank.loginAsStaff(page);
  // On the post: a button, not a link, downloading the latest under its name.
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const onPost = page.locator(".vselbar").getByRole("button", { name: "Final Thumbnail" });
  await expect(onPost).toBeVisible({ timeout: 20_000 });
  const [fromPost] = await Promise.all([page.waitForEvent("download"), onPost.click()]);
  expect(fromPost.suggestedFilename()).toBe("frame-at-0-02.png");
  await expect(page).toHaveURL(new RegExp(`/creatives/${frank.creativeId}$`));

  // In the table, the same.
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const inTable = page.locator("tr[data-row]").first().getByRole("button", { name: "Final Thumbnail" });
  await expect(inTable).toBeVisible({ timeout: 20_000 });
  const [fromTable] = await Promise.all([page.waitForEvent("download"), inTable.click()]);
  expect(fromTable.suggestedFilename()).toBe("frame-at-0-02.png");

  // Never a client's, though they see the thumbnail itself.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const c = await ctx.newPage();
  await frank.loginAsClient(c);
  await c.goto(`${APP_URL}/projects/${frank.projectId}`);
  await expect(c.locator("tr[data-row]").first()).toBeVisible({ timeout: 20_000 });
  await expect(c.getByRole("button", { name: "Final Thumbnail" })).toHaveCount(0);
  await c.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(c.locator(".stage-h")).toBeVisible({ timeout: 20_000 });
  await expect(c.getByRole("button", { name: "Final Thumbnail" })).toHaveCount(0);
  await ctx.close();

  // A link saved goes first.
  await admin.from("creative_thumbnail_links").insert({ creative_id: frank.creativeId, url: THUMB });
  await page.reload();
  await expect(page.locator("tr[data-row]").first().getByRole("link", { name: "Final Thumbnail" })).toHaveAttribute("href", THUMB, { timeout: 20_000 });
  await expect(page.locator("tr[data-row]").first().getByRole("button", { name: "Final Thumbnail" })).toHaveCount(0);
});

// A video's Creative cards show its thumbnail in place of the first frame,
// which often drew blank, and the Content tab runs Creative, Final Asset,
// Thumbnail, Final Thumbnail (direct instruction, 7 Dec 2026).
test("a video's Creative cards show its thumbnail, and Final Thumbnail follows the Thumbnail", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await admin.from("creatives").update({ format: "ig_reel", formats: ["ig_reel"] }).eq("id", frank.creativeId);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const addAsset = async (name: string, mime: string) => {
    const key = `${frank.agencyId}/${frank.creativeId}/${name}`;
    await admin.storage.from("assets").upload(key, PNG, { contentType: mime === "video/mp4" ? "image/png" : mime, upsert: true });
    return (await admin.from("assets").insert({ agency_id: frank.agencyId, storage_key: key, filename: name, mime_type: mime, bytes: PNG.length, created_by: staffId }).select("id").single()).data!.id as string;
  };
  const video = await addAsset("reel-cut.mp4", "video/mp4");
  await admin.from("creative_versions").insert({ creative_id: frank.creativeId, version_no: 1, asset_id: video, created_by: staffId });
  const thumb = await addAsset("cover.png", "image/png");
  await admin.from("thumbnail_versions").insert({ creative_id: frank.creativeId, version_no: 1, asset_id: thumb, created_by: staffId });

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(async () => {
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("tab", { name: "Content" }).click({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  const card = page.getByRole("button", { name: "Version 1", exact: true });
  await expect(card.locator("img")).toHaveAttribute("alt", "reel-cut.mp4, its thumbnail", { timeout: 20_000 });
  await expect(card.locator("video")).toHaveCount(0);
  expect(await page.locator(".mtabbody > .msection-h").allTextContents()).toEqual(
    expect.arrayContaining(["Creative", "Final Asset", "Thumbnail", "Final Thumbnail"]),
  );
  const order = (await page.locator(".mtabbody > .msection-h").allTextContents()).filter((t) => ["Creative", "Final Asset", "Thumbnail", "Final Thumbnail"].includes(t));
  expect(order).toEqual(["Creative", "Final Asset", "Thumbnail", "Final Thumbnail"]);
});

// Final Asset and Final Thumbnail as columns (direct instruction, 26 Dec
// 2026: every field in the post's window has its column): unticked till
// chosen, then the link itself, with Add and Update, and no button under
// Creative as well. The team's only.
test("Final Asset and Final Thumbnail have columns of their own", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  await admin
    .from("creatives")
    .update({ scheduled_at: new Date().toISOString(), format: "ig_reel", formats: ["ig_reel"] })
    .eq("id", frank.creativeId);
  const { error } = await admin.from("creative_asset_links").insert({ creative_id: frank.creativeId, url: LINK });
  if (error) throw error;
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const row = page.locator("tr[data-row]").first();
  await expect(row.getByRole("link", { name: "Final Asset" })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".tbl th", { hasText: "Final Asset" })).toHaveCount(0);

  await page.getByRole("button", { name: /^Columns/ }).click();
  await page.getByRole("checkbox", { name: /^Show Final Asset/ }).click();
  await page.getByRole("checkbox", { name: /^Show Final Thumbnail/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".tbl th", { hasText: "Final Asset" })).toBeVisible();
  const link = row.getByRole("link", { name: LINK });
  await expect(link).toHaveAttribute("href", LINK);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(row.getByRole("button", { name: "Update Final Asset" })).toBeVisible();
  await expect(row.getByRole("link", { name: "Final Asset", exact: true })).toHaveCount(0);
  // Add opens the window at its field.
  await row.getByRole("button", { name: "Add Final Thumbnail" }).click();
  await expect(page.locator("#thumbLink")).toBeFocused();

  // A client has neither column, chosen or not.
  const ctx = await browser.newContext();
  const client = await ctx.newPage();
  await frank.loginAsClient(client);
  await client.goto(`${APP_URL}/projects/${frank.projectId}`);
  await expect(client.locator("tr[data-row]").first()).toBeVisible({ timeout: 20_000 });
  await client.getByRole("button", { name: /^Columns/ }).click();
  await expect(client.locator(".colpop")).toBeVisible();
  await expect(client.locator(".colpop")).not.toContainText("Final Asset");
  await ctx.close();
});
