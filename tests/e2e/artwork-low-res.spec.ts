import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// A post's artwork removed after it went live keeps a 400px copy of each
// image that has one (phase219, decided directly 13 Dec 2026): only the
// original and its 1080px copy go, and the copy shows wherever the picture
// did, with a note on the post's page and in the hover and a badge on the
// small phones. An image with no small copy goes as before. Removed
// through the app's own route, as an Admin.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

test("removing a live post's artwork keeps a low-res copy, marked as one", async ({ page, frank }) => {
  test.setTimeout(150_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const id = frank.creativeId;
  const tenDaysAgo = new Date(Date.now() - 10 * 86400_000).toISOString();
  await admin.from("creatives").update({ formats: ["ig_carousel"], format: "ig_carousel", slide_count: 2, scheduled_at: tenDaysAgo }).eq("id", id);
  // Slide 1 with its copies; slide 2 from before the copies, with none.
  const k1 = `${frank.agencyId}/${id}/one.png`;
  const k2 = `${frank.agencyId}/${id}/two.png`;
  for (const k of [k1, `${k1}.preview`, `${k1}.thumb`, k2])
    expect((await admin.storage.from("assets").upload(k, PNG, { contentType: "image/png" })).error).toBeNull();
  const { data: assets } = await admin
    .from("assets")
    .insert([k1, k2].map((k) => ({ agency_id: frank.agencyId, storage_key: k, filename: k.split("/").pop(), mime_type: "image/png", bytes: PNG.length, created_by: staffId })))
    .select("id, storage_key");
  const a1 = assets!.find((a) => a.storage_key === k1)!.id;
  const a2 = assets!.find((a) => a.storage_key === k2)!.id;
  const { data: v } = await admin.from("creative_versions").insert({ creative_id: id, version_no: 1, asset_id: a1, created_by: staffId }).select("id").single();
  await admin.from("creative_version_slides").insert([
    { creative_version_id: v!.id, position: 1, asset_id: a1 },
    { creative_version_id: v!.id, position: 2, asset_id: a2 },
  ]);
  await admin.from("creatives").update({ stage: 6, status_id: null }).eq("id", id);

  await frank.loginAsStaff(page);
  const res = await page.request.post(`${APP_URL}/api/creatives/remove-artwork`, { data: { creativeId: id } });
  expect(res.status()).toBe(200);
  // Slide 1 kept, marked; slide 2 gone; nothing left to remove.
  expect((await admin.from("assets").select("original_removed_at").eq("id", a1).single()).data!.original_removed_at).not.toBeNull();
  expect((await admin.from("assets").select("id").eq("id", a2)).data).toEqual([]);
  expect((await admin.from("creative_version_slides").select("position, asset_id").eq("creative_version_id", v!.id)).data).toEqual([{ position: 1, asset_id: a1 }]);
  expect((await admin.rpc("creative_has_artwork", { p_creative_id: id })).data).toBe(false);
  // Only the 400px copy left in storage.
  const { data: files } = await admin.storage.from("assets").list(`${frank.agencyId}/${id}`);
  expect(files!.map((f) => f.name).sort()).toEqual(["one.png.thumb"]);

  // The post's page shows the copy, and says so; an AI check says why not.
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${APP_URL}/creatives/${id}`);
  await expect(page.locator(".ig .lowres-note")).toContainText("Original removed on", { timeout: 15_000 });
  await expect(page.locator(".ig .ig-media img").first()).toHaveAttribute("src", /one\.png\.thumb/);
  const check = await page.request.post(`${APP_URL}/api/ai/check-design`, { data: { creativeId: id } });
  expect(check.status()).toBe(400);
  expect((await check.json()).error).toContain("original artwork was removed");

  // A badge in the Table and on the Board; the note in the hover.
  // In its own month: ten days ago can be last month.
  await page.goto(`${APP_URL}/projects/${frank.projectId}?month=${tenDaysAgo.slice(0, 7)}`);
  await page.waitForSelector(".tblwrap, .empty");
  await expect(page.locator(".artcell .lowres-badge")).toHaveCount(1, { timeout: 15_000 });
  await page.getByRole("button", { name: "Board", exact: true }).click();
  await expect(page.locator(".board-card .lowres-badge")).toHaveCount(1, { timeout: 15_000 });
  await page.locator(".board-card").first().hover();
  await expect(page.locator(".evpop.on .lowres-note")).toBeVisible({ timeout: 15_000 });

  // With nothing kept, struck through: never "No artwork yet".
  await admin.from("creative_version_slides").delete().eq("creative_version_id", v!.id);
  await admin.from("creative_versions").update({ asset_id: null }).eq("id", v!.id);
  await page.reload();
  await page.getByRole("button", { name: "Board", exact: true }).click().catch(() => {});
  await expect(page.locator(".board-card .noart-ic.removed")).toHaveCount(1, { timeout: 15_000 });
});
