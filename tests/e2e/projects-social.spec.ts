import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Social formats in Projects (direct instruction, 30 Dec 2026): Amazon,
// Print and Events and Other offer them; Web and Email keep to their own.
test("Amazon, Print and Events and Other offer social formats, Web and Email don't, and one shows in a phone", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const project = await frank.createContinuousProject();
  const mem = (await admin.from("memberships").select("id").eq("user_id", staffId).eq("agency_id", frank.agencyId).single()).data!;
  await admin.from("project_access").insert({ membership_id: mem.id, project_id: project });
  const post = await frank.createContinuousCreative(project, { name: "Launch day post", dueOn: new Date().toISOString().slice(0, 10) });
  await admin.from("creatives").update({ format: "print", formats: ["print"], stage: 4 }).eq("id", post).throwOnError();
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [type, social] of [["Amazon", true], ["Web", false], ["Email", false], ["Other", true], ["Print and Events", true]] as const) {
    await admin.from("projects").update({ type }).eq("id", project).throwOnError();
    await page.goto(`${APP_URL}/creatives/${post}`);
    await page.getByRole("button", { name: "Edit", exact: true }).first().click();
    await page.getByRole("tab", { name: "Brief" }).click();
    await page.locator(".modal .fmtpick").click();
    const list = page.getByRole("dialog", { name: "Formats" });
    await expect(list.getByRole("checkbox", { name: /Other Creative Set/ })).toBeVisible();
    await expect(list.getByRole("checkbox", { name: /^Instagram Carousel/ })).toHaveCount(social ? 1 : 0);
    // Paid ads stay with planners.
    await expect(list.getByRole("checkbox", { name: /^Meta Feed Ad/ })).toHaveCount(0);
  }
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/picker.png` });
  // Print and Events: made an Instagram Post, it has a caption and a phone.
  const list = page.getByRole("dialog", { name: "Formats" });
  await list.getByRole("checkbox", { name: /^Instagram Post/ }).click();
  await list.getByRole("checkbox", { name: /Flyer or Poster/ }).click();
  await page.locator(".modal .fmtpick").click();
  await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(async () => (await admin.from("creatives").select("formats").eq("id", post).single()).data).toEqual({ formats: ["ig_feed"] });
  await page.getByRole("tab", { name: "Content" }).click();
  await page.getByRole("button", { name: /^(Caption|Copy)/ }).first().click();
  await expect(page.locator('[data-copy-field="caption"]')).toBeVisible();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/print-caption.png` });
  await page.goto(`${APP_URL}/creatives/${post}`);
  await expect(page.locator(".phoneframe [data-platform]")).toHaveAttribute("data-platform", "instagram", { timeout: 20_000 });
  // Its table can now be narrowed by platform.
  await page.goto(`${APP_URL}/projects/${project}`);
  await page.getByRole("button", { name: /^Filters/ }).click();
  await expect(page.getByRole("dialog", { name: "Filters" }).getByRole("button", { name: "Platform", exact: true })).toBeVisible();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/filters.png` });
});
