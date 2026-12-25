import type { Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, type Frank } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// A client's logo stands in for the photo of their people (direct
// instruction, 24 Dec 2026), until someone adds their own.

async function image(page: Page, width: number, height: number, colour: string) {
  const b64 = await page.evaluate(
    ([w, h, c]) => {
      const el = document.createElement("canvas");
      el.width = w as number;
      el.height = h as number;
      const g = el.getContext("2d")!;
      g.fillStyle = c as string;
      g.fillRect(0, 0, w as number, h as number);
      return el.toDataURL("image/png").split(",")[1];
    },
    [width, height, colour],
  );
  return Buffer.from(b64, "base64");
}

async function asset(frank: Frank, by: string, folder: string, file: Buffer) {
  const key = `${frank.agencyId}/${folder}/${crypto.randomUUID()}-face.png`;
  const { error: up } = await admin.storage.from("assets").upload(key, file, { contentType: "image/png" });
  if (up) throw up;
  const { data, error } = await admin
    .from("assets")
    .insert({ agency_id: frank.agencyId, storage_key: key, filename: "face.png", mime_type: "image/png", bytes: file.length, created_by: by })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

const width = (img: ReturnType<Page["locator"]>) => expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth), { timeout: 15_000 });

test("a client's comments and approval carry their logo, or the person's own photo", async ({ page, browser, frank }) => {
  test.setTimeout(150_000);
  const { data: people } = await admin.from("users").select("id, email").in("email", [frank.staffEmail, frank.clientEmail]);
  const staffId = people!.find((p) => p.email === frank.staffEmail)!.id as string;
  const clientId = people!.find((p) => p.email === frank.clientEmail)!.id as string;
  await admin
    .from("client_preferences")
    .upsert({ client_id: frank.clientId, notify_in_app: true, notify_email: false, notify_who: "everyone" }, { onConflict: "client_id" });
  // A wide logo (300) and a square photo (200), told apart by width.
  const logo = await asset(frank, staffId, "logos", await image(page, 300, 100, "#0f766e"));
  const photo = await asset(frank, clientId, `avatars/${clientId}`, await image(page, 200, 200, "#b91c1c"));

  const say = async (body: string, extra: Record<string, unknown> = {}) => {
    const { data, error } = await admin
      .from("comments")
      .insert({ creative_id: frank.creativeId, author_id: clientId, body, visibility: "public", ...extra })
      .select("id")
      .single();
    if (error) throw error;
    return data.id as string;
  };
  const first = await say("Client says hello");
  await say("Client replies", { parent_id: first });
  await frank.insertCommentAsStaff("Team says hello", "public");
  await frank.createClientContact("Priya Client", frank.clientEmail);
  await admin
    .from("creatives")
    .update({ stage: 5, approved_at: new Date().toISOString(), approved_by_name: "Priya Client", approved_by_email: frank.clientEmail })
    .eq("id", frank.creativeId);
  const token = await frank.createSharedLink();

  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const comment = page.locator(".cmt", { hasText: "Client says hello" }).first();
  const team = page.locator(".cmt", { hasText: "Team says hello" });
  const panel = page.getByRole("dialog", { name: "Notifications" });
  const open = async () => {
    await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
    await expect(comment).toBeVisible({ timeout: 20_000 });
    await expect(team).toBeVisible();
  };

  // No logo and no photo: initials, as before.
  await open();
  await expect(comment.locator(".who").first()).toHaveText(/\S/);
  await expect(comment.locator(".pavatar img")).toHaveCount(0);

  // The logo, whole, on the comment, its reply and both notifications; the
  // team's own comment isn't the client's.
  await admin.from("clients").update({ logo_asset_id: logo }).eq("id", frank.clientId);
  await open();
  await expect(comment.locator(".pavatar.clogo img")).toHaveCount(2, { timeout: 15_000 });
  await width(comment.locator(".pavatar.clogo img").first()).toBe(300);
  await expect(comment.locator(".pavatar.clogo img").first()).toHaveCSS("object-fit", "contain");
  // Edged as every client logo is: a line over the picture.
  expect(await comment.locator(".pavatar.clogo").first().evaluate((el) => getComputedStyle(el, "::after").boxShadow)).toBe("rgba(0, 0, 0, 0.25) 0px 0px 0px 1px inset");
  await expect(team.locator(".pavatar img")).toHaveCount(0);
  await page.getByRole("button", { name: "Notifications" }).click();
  await expect(panel.locator(".nrow", { hasText: "commented on" }).first()).toBeVisible({ timeout: 20_000 });
  await width(panel.locator(".nrow", { hasText: "commented on" }).first().locator(".clogo img")).toBe(300);
  await width(panel.locator(".nrow", { hasText: "approved" }).first().locator(".clogo img")).toBe(300);

  // Their own photo instead, once they have one.
  await admin.from("users").update({ avatar_asset_id: photo }).eq("id", clientId);
  try {
    await open();
    await width(comment.locator(".pavatar img").first()).toBe(200);
    await expect(comment.locator(".pavatar.clogo")).toHaveCount(0);
    await page.getByRole("button", { name: "Notifications" }).click();
    await width(panel.locator(".nrow", { hasText: "commented on" }).first().locator(".pavatar img")).toBe(200);
    await width(panel.locator(".nrow", { hasText: "approved" }).first().locator(".pavatar img")).toBe(200);
  } finally {
    await admin.from("users").update({ avatar_asset_id: null }).eq("id", clientId);
  }

  // Logged by the team for the client: the client's, via whoever logged it.
  // (Seeded: the person who logs one isn't told of it themselves.)
  const { data: logged, error: logErr } = await admin
    .from("comments")
    .insert({ creative_id: frank.creativeId, author_id: staffId, body: "Said by phone", visibility: "public", for_client: true, client_source: "whatsapp" })
    .select("id")
    .single();
  expect(logErr).toBeNull();
  const { error: noteErr } = await admin
    .from("notifications")
    .insert({ agency_id: frank.agencyId, user_id: staffId, kind: "client_comment", creative_id: frank.creativeId, comment_id: logged!.id, in_app: true, email_due: false });
  expect(noteErr).toBeNull();
  await open();
  await page.getByRole("button", { name: "Notifications" }).click();
  await expect(panel.locator(".nrow", { hasText: "Said by phone" })).toContainText("E2E Test Client, via E2E Staff (WhatsApp), commented on E2E Test Creative", { timeout: 20_000 });

  // A review link has the logo too, for someone not signed in.
  const guest = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const g = await guest.newPage();
  await g.goto(`${APP_URL}/review/${token}`);
  await width(g.locator(".pavatar.clogo img").first()).toBe(300);
  await guest.close();
});

// Pointing at a notification shows its post, as the table's Creative does
// (direct instruction, 25 Dec 2026), from any page: with that post's own
// client and artwork. Not for one about no post, nor on a phone.
test("a notification shows its post on hover", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id as string;
  const art = await asset(frank, staffId, frank.creativeId, await image(page, 400, 500, "#7c3aed"));
  const { error } = await admin.from("creative_versions").insert({ creative_id: frank.creativeId, version_no: 1, asset_id: art, created_by: staffId });
  expect(error).toBeNull();
  await frank.createCopyVersion(frank.creativeId, 1, { caption: "Glow into the new year" });
  const { data: ann, error: annErr } = await admin
    .from("announcements")
    .insert({ agency_id: frank.agencyId, title: "Office closed", body: "Back Monday", audience: "team", created_by: staffId })
    .select("id")
    .single();
  expect(annErr).toBeNull();
  const { error: noteErr } = await admin.from("notifications").insert([
    { agency_id: frank.agencyId, user_id: staffId, kind: "client_approval", creative_id: frank.creativeId, in_app: true },
    { agency_id: frank.agencyId, user_id: staffId, kind: "announcement", announcement_id: ann!.id, in_app: true, read_at: new Date().toISOString() },
  ]);
  expect(noteErr).toBeNull();

  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/dashboard`);
  await page.getByRole("button", { name: "Notifications" }).click();
  const panel = page.getByRole("dialog", { name: "Notifications" });
  const about = panel.locator(".nrow", { hasText: "approved" });
  await expect(about).toBeVisible({ timeout: 20_000 });
  // Got ready as the panel opened (reported directly, 25 Dec 2026: it
  // showed late): with the post's own lookups held up, a hover still opens
  // on its artwork, caption and client.
  await page.waitForLoadState("networkidle");
  await page.route(/rest\/v1\/(creative_versions|copy_versions|thumbnail_versions|projects)/, async (r) => {
    await new Promise((ok) => setTimeout(ok, 5000));
    await r.continue().catch(() => {});
  });
  const card = page.locator(".evpop.on");
  await about.hover();
  await expect(card).toContainText("Glow into the new year", { timeout: 3_000 });
  await expect(card).toContainText("E2E Test Client");
  await width(card.locator(`img[alt="E2E Test Creative"]`)).toBe(400);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  // Beside the panel, not over it, and wholly on the screen.
  const c = (await card.boundingBox())!;
  const p = (await panel.boundingBox())!;
  expect(c.x + c.width).toBeLessThanOrEqual(p.x + 1);
  expect(c.x).toBeGreaterThanOrEqual(0);
  expect(c.y + c.height).toBeLessThanOrEqual(900);
  // Held while the pointer is on it, a click there leaving the panel open.
  await card.hover();
  await page.waitForTimeout(500);
  await expect(card).toBeVisible();
  await page.mouse.down();
  await page.mouse.up();
  await expect(panel).toBeVisible();
  // Off both, or on one about no post: gone.
  await panel.locator(".nrow", { hasText: "announced" }).hover();
  await expect(card).toHaveCount(0);
  await page.waitForTimeout(500);
  await expect(card).toHaveCount(0);
  // Opening it puts the preview away too.
  await about.hover();
  await expect(card).toBeVisible();
  await about.click();
  await page.waitForURL(`**/creatives/${frank.creativeId}`, { timeout: 15_000 });
  await expect(card).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${APP_URL}/dashboard`);
  await page.getByRole("button", { name: /^Notifications/ }).last().click();
  await about.hover({ timeout: 20_000 });
  await page.waitForTimeout(600);
  await expect(card).toHaveCount(0);
});
