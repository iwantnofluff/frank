import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// A late post's date in red on its own page (direct instruction, 13 Dec
// 2026), as the table's: past its planned date and not live. Above the
// phone on a computer, beside the formats on a phone; an on-time post's
// date as it was.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("a late post's date is red on its page, on a computer and a phone", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("creatives").update({ scheduled_at: new Date(Date.now() - 3 * 86400000).toISOString(), stage: 3 }).eq("id", frank.creativeId);
  const onTime = await frank.createCreativeAtStage(3, "On time post");
  await admin.from("creatives").update({ scheduled_at: new Date(Date.now() + 5 * 86400000).toISOString() }).eq("id", onTime);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(page.locator(".pnav-cur .pnav-late")).toHaveCSS("color", "rgb(255, 0, 0)", { timeout: 20_000 });
  await page.goto(`${APP_URL}/creatives/${onTime}`);
  await expect(page.locator(".pnav-cur b")).toHaveText("On time post", { timeout: 20_000 });
  await expect(page.locator(".pnav-cur .pnav-late")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(page.locator(".mpost-date.late")).toHaveCSS("color", "rgb(255, 0, 0)", { timeout: 20_000 });
});
