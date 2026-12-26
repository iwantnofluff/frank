import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, chooseFormat } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// A Review workflow for Project types (phase228, decided directly 19 Dec
// 2026): a website or an emailer is made elsewhere and reviewed here. A new
// item of a Web project, made through a real session, starts In Production
// (never in Concept awaiting approval); its window has no Production tab,
// folds Concept and Design away, and its Checks leave out Check Creative
// and Check Design. An Amazon project (Create) is as before.
test("a Review type's item starts In Production with a lighter window; a Create type's as before", async ({ page, frank }) => {
  test.setTimeout(180_000);
  const web = await frank.createContinuousProject();
  await admin.from("projects").update({ type: "Web" }).eq("id", web);
  // A second Project (the fixture makes one), and the staff member on both.
  const { data: amz } = await admin
    .from("projects")
    .insert({ client_id: frank.clientId, name: `E2E Amazon ${Date.now()}`, delivery: "continuous", type: "Amazon" })
    .select("id")
    .single();
  const amazon = amz!.id as string;
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const mem = (await admin.from("memberships").select("id").eq("user_id", staffId).eq("agency_id", frank.agencyId).single()).data!;
  await admin.from("project_access").insert([
    { membership_id: mem.id, project_id: web },
    { membership_id: mem.id, project_id: amazon },
  ]);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });

  const make = async (projectId: string, name: string, format: string) => {
    await page.goto(`${APP_URL}/projects/${projectId}`);
    await page.getByRole("button", { name: "New Asset", exact: true }).click();
    await page.fill("#nbName", name);
    await page.fill("#nbDue", "2027-06-10");
    await chooseFormat(page, format);
    return page.locator(".modal").last();
  };

  // Web: Concept and Design folded, opening when clicked.
  const win = await make(web, "Review Landing", "Landing Page");
  const concept = win.locator(".msection-fold", { hasText: "Concept" });
  await expect(concept).toHaveAttribute("aria-expanded", "false");
  await expect(win.locator("#nbConcept")).toHaveCount(0);
  await concept.click();
  await expect(win.locator("#nbConcept")).toBeVisible();
  await expect(win.locator(".msection-fold", { hasText: "Design" })).toHaveAttribute("aria-expanded", "false");
  await page.click('button:has-text("Create Asset")');
  // Made, it moves on to Content, never the Production it doesn't have
  // (reported directly, 19 Dec 2026: it landed there, no tab picked).
  await expect(page.locator(".modal .mtabs [role=tab][aria-selected=true]")).toHaveText("Content");
  await expect(page.locator(".modal").getByText("Text on Image", { exact: true })).toHaveCount(0);
  // Copy folded too on the Content tab (direct instruction, 19 Dec 2026),
  // and no greyed Alt Text or Meta ad rows for a landing page.
  await page.locator(".modal .mtabs").getByRole("tab", { name: "Content" }).click();
  const copy = page.locator(".modal .msection-fold", { hasText: "Copy" });
  await expect(copy).toHaveAttribute("aria-expanded", "false");
  await copy.click();
  await expect(page.locator(".modal").getByText("Headline", { exact: true })).toBeVisible();
  await expect(page.locator(".modal .field.unused")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await admin.from("creatives").select("stage").eq("project_id", web).maybeSingle()).data?.stage ?? null, { timeout: 20_000 }).toBe(2);
  const { data: item } = await admin.from("creatives").select("id").eq("project_id", web).single();

  // Its window: no Production tab, no creative checks.
  await page.goto(`${APP_URL}/creatives/${item!.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const tabs = page.locator(".modal .mtabs [role=tab]");
  await expect(tabs).toHaveText(["Brief", "Content", "Checks"]);
  await page.locator(".modal .mtabs").getByRole("tab", { name: "Checks" }).click();
  await expect(page.locator("#check-brand")).toBeVisible();
  await expect(page.locator("#check-creative")).toHaveCount(0);
  await expect(page.locator("#check-design")).toHaveCount(0);
  // And nothing asks for its Concept to be approved.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Approve Concept" })).toHaveCount(0);

  // Amazon (Create): starts at Concept, every tab, Concept open.
  const win2 = await make(amazon, "Create Listing", "Listing Main Image");
  await expect(win2.locator(".msection-fold")).toHaveCount(0);
  await expect(win2.locator("#nbConcept")).toBeVisible();
  await page.click('button:has-text("Create Asset")');
  await expect.poll(async () => (await admin.from("creatives").select("stage").eq("project_id", amazon).maybeSingle()).data?.stage ?? null, { timeout: 20_000 }).toBe(1);
  const { data: item2 } = await admin.from("creatives").select("id").eq("project_id", amazon).single();
  await page.goto(`${APP_URL}/creatives/${item2!.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.locator(".modal .mtabs [role=tab]")).toHaveText(["Brief", "Production", "Content", "Checks"]);
});

// A Review type's page shows alone (decided directly, 21 Dec 2026): a
// website comes with its words in it, so its post has no "No copy yet" or
// Write Copy under the window, nor stand-in lines for the rest of the
// page. A Create type's post still asks for copy.
test("a Review type's page has no copy prompt or stand-in lines; a Create type's still asks", async ({ page, frank }) => {
  const web = await frank.createContinuousProject();
  await admin.from("projects").update({ type: "Web" }).eq("id", web);
  const page1 = await frank.createContinuousCreative(web, { name: "Home Page", dueOn: "2027-06-10" });
  await admin.from("creatives").update({ formats: ["lp"], format: "lp" }).eq("id", page1);
  const { data: amz } = await admin
    .from("projects")
    .insert({ client_id: frank.clientId, name: `E2E Amazon ${Date.now()}`, delivery: "continuous", type: "Amazon" })
    .select("id")
    .single();
  const listing = await frank.createContinuousCreative(amz!.id as string, { name: "Listing", dueOn: "2027-06-10" });
  await admin.from("creatives").update({ formats: ["amz_gallery"], format: "amz_gallery" }).eq("id", listing);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto(`${APP_URL}/creatives/${page1}`);
  await expect(page.locator(".tb.web").first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("No copy yet.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Write Copy" })).toHaveCount(0);
  await expect(page.locator(".web-more")).toHaveCount(0);

  await page.goto(`${APP_URL}/creatives/${listing}`);
  // Still in Concept with nothing made, it opens on its Brief.
  await expect(page.locator(".brief").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("navigation", { name: "Review sections" }).getByRole("button", { name: "Content" }).click();
  await expect(page.getByText("No copy yet.")).toBeVisible({ timeout: 20_000 });
});
