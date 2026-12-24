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
