import { createClient } from "@supabase/supabase-js";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { test, expect, APP_URL } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function png(w: number, h: number): Buffer {
  const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const h0 = Buffer.alloc(13); h0.writeUInt32BE(w, 0); h0.writeUInt32BE(h, 4); h0[8] = 8; h0[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = Math.round(240 * (x / w)); raw[o + 1] = Math.round(120 + 100 * (y / h)); raw[o + 2] = 200; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", h0), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}


// An area on a long web page (reported directly, 20 Dec 2026: Area didn't
// work on a web page). The size an area must reach was 2% of the artwork,
// which on a page many screens long is more than a box of a usual size: it
// counts by how far it's dragged on screen now.
test("an area drawn on a long landing page is placed and posted", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("creatives").update({ format: "lp", formats: ["lp"] }).eq("id", frank.creativeId);
  const img = png(1440, 6000);
  const path = `${frank.agencyId}/${frank.creativeId}/${crypto.randomUUID()}-page.png`;
  await admin.storage.from("assets").upload(path, img, { contentType: "image/png" });
  const { data: asset } = await admin.from("assets").insert({ agency_id: frank.agencyId, storage_key: path, filename: "page.png", mime_type: "image/png", bytes: img.length, created_by: staffId }).select("id").single();
  await admin.from("creative_versions").insert({ creative_id: frank.creativeId, version_no: 1, asset_id: asset!.id, created_by: staffId });
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const art = page.locator(".tb.web .ig-media img");
  await expect(art).toBeVisible({ timeout: 20_000 });
  const screen = (await page.locator(".pf-screen").boundingBox())!;
  await page.getByTitle("Area comment").click();
  // A box about 160 × 60 on screen, in the window's middle.
  const x = screen.x + screen.width * 0.3;
  const y = screen.y + screen.height * 0.4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 160, y + 60, { steps: 8 });
  await page.mouse.up();
  const box = page.locator("aside.cmts > .composer");
  await expect(box.locator(".cdraft")).toHaveText("Area 1");
  await page.keyboard.type("Tighten this block");
  await box.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.locator(".cmt:not(.pending)", { hasText: "Tighten this block" }).locator(".anchor")).toHaveText("Area 1", { timeout: 15_000 });
  const { data: row } = await admin.from("comments").select("anchor").eq("body", "Tighten this block").single();
  expect(row!.anchor).toMatchObject({ type: "region", n: 1 });
});

// A web page shown sharp (reported directly, 20 Dec 2026: it looked
// blurry), yet not at its full weight (a 20MB original was too heavy).
// Larger than a phone, it's drawn from its large copy (2880 wide at most),
// else its original, never the lighter 1080px copy; a phone's post keeps the
// lighter copy. On the post's page and its review link alike.
test("a web page shows its large copy, else its original; a phone's post its lighter copy", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const path = `${frank.agencyId}/${frank.creativeId}/${crypto.randomUUID()}-page.png`;
  await admin.storage.from("assets").upload(path, png(3000, 2000), { contentType: "image/png" });
  // Its lighter copy beside it, as an upload makes one.
  await admin.storage.from("assets").upload(`${path}.preview`, png(1080, 720), { contentType: "image/png" });
  const { data: asset } = await admin.from("assets").insert({ agency_id: frank.agencyId, storage_key: path, filename: "page.png", mime_type: "image/png", bytes: 1000, created_by: staffId }).select("id").single();
  await admin.from("creative_versions").insert({ creative_id: frank.creativeId, version_no: 1, asset_id: asset!.id, created_by: staffId });
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const shownWidth = () => page.locator(".phoneframe .ig-media img").first().evaluate((img) => (img as HTMLImageElement).naturalWidth);

  await admin.from("creatives").update({ format: "lp", formats: ["lp"] }).eq("id", frank.creativeId);
  // No large copy yet (uploaded before them): its original.
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect.poll(shownWidth, { timeout: 20_000 }).toBe(3000);
  // With one, the large copy, on the page and the review link.
  await admin.storage.from("assets").upload(`${path}.large`, png(2880, 1920), { contentType: "image/png" });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect.poll(shownWidth, { timeout: 20_000 }).toBe(2880);
  const token = await frank.createSharedLink();
  await page.goto(`${APP_URL}/review/${token}`);
  await expect.poll(shownWidth, { timeout: 20_000 }).toBe(2880);

  await admin.from("creatives").update({ format: "ig_feed", formats: ["ig_feed"] }).eq("id", frank.creativeId);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect.poll(shownWidth, { timeout: 20_000 }).toBe(1080);
});
