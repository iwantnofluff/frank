import { createClient } from "@supabase/supabase-js";
import { test, expect, goToMonth, chooseFormat, showStatuses, openFilters, pickOnly } from "./fixtures";

// The saved-view Save button is a .split; so, now, is New Post's — this is
// the one that saves the view.
function viewSaveSplit(page: import("@playwright/test").Page) {
  return page.locator(".split", { hasText: "Save View" });
}

test("project calendar", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  // ProjectCalendarTable's own empty state ("Nothing scheduled") covers
  // the case where the current month has nothing in it, same as .empty
  // elsewhere.
  await page.waitForSelector(".tblwrap, .empty");
  // useIsStaff (useMyAgency + useMyMembership) resolves on its own,
  // independent of useProject/useCreatives — the New Brief button and the
  // Settings nav item both fail closed (hidden) until it does. Without
  // this wait the screenshot races ahead and can land on that hidden
  // state under worker concurrency, same shape as the dashboard's stat
  // cards needing their own explicit wait.
  await page.getByRole("button", { name: "New Post", exact: true }).waitFor();
  // The view opens on the current month, so its name (and the empty
  // state's sentence naming it) changes every month — masked so the
  // baseline doesn't go stale on the 1st.
  await expect(page).toHaveScreenshot("project-calendar.png", {
    mask: [page.locator(".calmonth"), page.locator(".empty span")],
  });
});

test("project calendar — jumps to the month of a newly created brief", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");

  await page.getByRole("button", { name: "New Post", exact: true }).click();
  await page.fill("#nbName", "Calendar Jump E2E");
  await page.fill("#nbDate", "2027-06-10");
  await chooseFormat(page);
  await page.click('button:has-text("Create Post")');

  await expect(page.locator(".calmonth")).toHaveText("Jun 2027");
  await expect(page.locator(".pname", { hasText: "Calendar Jump E2E" })).toBeVisible();
});

test("project calendar — status filter narrows the visible rows", async ({ page, frank }) => {
  // Wide enough for the filters themselves (below 1,600px they're in
  // the Filters button, narrow-window.spec.ts).
  await page.setViewportSize({ width: 1680, height: 900 });
  // Fixture's default creative is stage 4 (Client Review), scheduled_at
  // 2027-03-15 — an extra stage-1 creative on the same date lets the
  // "Client Review" filter be checked against a real exclusion, not just
  // an empty vs. non-empty state.
  await frank.createCreativeAtStage(1, "Concept-Stage E2E");
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");

  await goToMonth(page, "March 2027");
  await expect(page.locator(".pname", { hasText: "Concept-Stage E2E" })).toBeVisible();

  // Idea, then the seven stages (In Production, phase102), any combination;
  // then Show Hidden, for posts on a status that hides them (phase143).
  await openFilters(page);
  await page.getByRole("button", { name: "Status", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Statuses" }).getByRole("checkbox")).toHaveText([
    "All Statuses", "0. Idea", "1. Concept", "2. In Production", "3. Internal Review", "4. Client Review", "5. Approved", "6. Live", "7. Cancel", "Show Hidden",
  ]);
  await page.keyboard.press("Escape");
  await showStatuses(page, ["4. Client Review"]);
  await expect(page.getByRole("button", { name: "Status", exact: true })).toHaveText("4. Client Review");
  await expect(page.locator(".pname", { hasText: "Concept-Stage E2E" })).toHaveCount(0);
  await expect(page.locator(".pname", { hasText: "E2E Test Creative" })).toBeVisible();
  await showStatuses(page, ["1. Concept", "4. Client Review"]);
  await expect(page.getByRole("button", { name: "Status", exact: true })).toHaveText("2 Statuses");
  await expect(page.locator(".pname", { hasText: "Concept-Stage E2E" })).toBeVisible();
});

test("project calendar — a post with no date is an Idea, the team's only, under the weeks in every month", async ({ page, frank }) => {
  // Wide enough for the filters themselves (below 1,600px they're in
  // the Filters button, narrow-window.spec.ts).
  await page.setViewportSize({ width: 1680, height: 900 });
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: me } = await admin.from("creatives").select("created_by").eq("id", frank.creativeId).single();
  const { error } = await admin
    .from("creatives")
    .insert({ project_id: frank.projectId, name: "Loyalty Card Idea", format: "ig_feed", formats: ["ig_feed"], stage: 1, created_by: me!.created_by });
  if (error) throw error;
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  // In every month, under the weeks (direct instruction), with posts that
  // month (March 2027, the fixture's) or none.
  await goToMonth(page, "March 2027");
  const band = page.locator("tr.ideaband");
  await expect(band).toHaveText(/No Scheduled Date\s*1 Idea/);
  await expect(page.locator("tr.wkband").last()).toHaveClass(/ideaband/);
  await expect(page.locator("tr[data-row]").last()).toContainText("Loyalty Card Idea");

  const row = page.locator("tr[data-row]", { hasText: "Loyalty Card Idea" });
  await expect(row.locator(".stg.idea")).toHaveText(/^0\.\s*Idea$/);
  // Not shown when Idea isn't among the statuses.
  await showStatuses(page, ["4. Client Review"]);
  await expect(band).toHaveCount(0);
  await showStatuses(page, ["0. Idea"]);
  await expect(band).toBeVisible();
  await expect(page.locator(".pname", { hasText: "E2E Test Creative" })).toHaveCount(0);
  // Not on the Review page: a click opens its Edit window here.
  await row.locator("td.sk3").click();
  await expect(page.locator("#nbName")).toBeFocused();
  expect(page.url()).toContain(`/projects/${frank.projectId}`);
  await page.getByRole("button", { name: "Cancel" }).last().click();
  // A date makes it a post like any other, at its own stage.
  await row.getByRole("button", { name: "Add Date" }).click();
  const pop = page.getByRole("dialog", { name: /Planned Date/ });
  await pop.getByLabel("Planned Date").fill("2027-03-17");
  await page.keyboard.press("Escape");
  await pop.getByRole("button", { name: "Save" }).click();
  await expect(pop).toHaveCount(0);
  await showStatuses(page, ["0. Idea", "1. Concept", "2. In Production", "3. Internal Review", "4. Client Review", "5. Approved", "6. Live", "7. Cancel"]);
  await expect(band).toHaveCount(0);
  const dated = page.locator("tr[data-row]", { hasText: "Loyalty Card Idea" });
  await expect(dated.locator("td.sk2")).toHaveText("17 Mar 27");
  // Clearing the date and saving takes it off again (reported directly:
  // Save stayed greyed): back under No Scheduled Date.
  await dated.getByRole("button", { name: "17 Mar 27" }).click();
  const again = page.getByRole("dialog", { name: /Planned Date/ });
  await again.getByLabel("Planned Date").fill("");
  await page.keyboard.press("Escape");
  await expect(again.getByRole("button", { name: "Save" })).toBeEnabled();
  await again.getByRole("button", { name: "Save" }).click();
  await expect(again).toHaveCount(0);
  await expect(band).toHaveText(/No Scheduled Date\s*1 Idea/);
  await expect(page.locator("tr[data-row]", { hasText: "Loyalty Card Idea" }).locator(".stg.idea")).toHaveText(/^0\.\s*Idea$/);
  // A month with no posts of its own: the Ideas still there.
  await goToMonth(page, "June 2027");
  await expect(page.locator("tr.ideaband")).toHaveText(/No Scheduled Date\s*1 Idea/);
});

test("project calendar — a client never sees an Idea", async ({ page, frank }) => {
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: me } = await admin.from("creatives").select("created_by").eq("id", frank.creativeId).single();
  const { data: idea, error } = await admin
    .from("creatives")
    .insert({ project_id: frank.projectId, name: "Secret Idea", format: "ig_feed", formats: ["ig_feed"], stage: 4, created_by: me!.created_by })
    .select("id")
    .single();
  if (error) throw error;
  await frank.loginAsClient(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await expect(page.locator(".pname", { hasText: "E2E Test Creative" })).toBeVisible();
  await expect(page.getByText("Secret Idea")).toHaveCount(0);
  await expect(page.locator("tr.ideaband")).toHaveCount(0);
  // Nor by its address.
  await page.goto(`/creatives/${idea!.id}`);
  await expect(page.getByText("Couldn’t load this creative")).toBeVisible();
});

test("project calendar — platform filter shows posts going out on that platform", async ({ page, frank }) => {
  // Wide enough for the filters themselves (below 1,600px they're in
  // the Filters button, narrow-window.spec.ts).
  await page.setViewportSize({ width: 1680, height: 900 });
  // Fixture's post is Instagram Post (Meta); one LinkedIn-only post beside it.
  const li = await frank.createCreativeAtStage(4, "LinkedIn Only E2E");
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { error } = await admin.from("creatives").update({ format: "li_image", formats: ["li_image"] }).eq("id", li);
  if (error) throw error;
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  const menu = await openFilters(page);
  // All of them, used here or not (direct instruction, 28 Dec 2026).
  await menu.getByRole("button", { name: "Platform", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Platforms" }).getByRole("checkbox")).toHaveText(["All Platforms", "Instagram", "Facebook", "LinkedIn", "Pinterest", "YouTube", "WhatsApp", "Google", "Other"]);
  await page.getByRole("dialog", { name: "Platforms" }).getByRole("button", { name: "Done" }).click();
  await pickOnly(page, "Platform", ["LinkedIn"]);
  await expect(page.locator(".pname", { hasText: "LinkedIn Only E2E" })).toBeVisible();
  await expect(page.locator(".pname", { hasText: "E2E Test Creative" })).toHaveCount(0);
  await pickOnly(page, "Platform", ["Instagram"]);
  await expect(page.locator(".pname", { hasText: "E2E Test Creative" })).toBeVisible();
  await expect(page.locator(".pname", { hasText: "LinkedIn Only E2E" })).toHaveCount(0);
});

test("project calendar — Calendar mode renders the day grid and hides the Columns button", async ({
  page,
  frank,
}) => {
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");

  await page.click('button[aria-pressed]:has-text("Calendar")');
  await page.waitForSelector(".calgrid");
  await expect(page.locator(".ev", { hasText: "E2E Test Creative" })).toBeVisible();
  await expect(page.locator('button:has-text("Columns")')).toHaveCount(0);

  await page.click('button[aria-pressed]:has-text("Table")');
  await expect(page.locator(".tbl")).toBeVisible();
  await expect(page.locator('button:has-text("Columns")')).toBeVisible();
});

test("project calendar — Columns picker hides and reshows a column", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  await expect(page.locator("th", { hasText: "Concept" })).toBeVisible();
  await page.click('button:has-text("Columns")');
  await page.waitForSelector(".colpop");
  await page.getByRole("checkbox", { name: /^Show Concept/ }).click();
  await expect(page.locator("th", { hasText: "Concept" })).toHaveCount(0);
  await expect(page.locator(".calbar button", { hasText: "Columns" })).toHaveText("Columns 20/33");

  await page.click('button:has-text("Columns")');
  await page.getByRole("checkbox", { name: /^Show Concept/ }).click();
  await expect(page.locator("th", { hasText: "Concept" })).toBeVisible();
});

test("project calendar — Week/Date/Day stay frozen while the table scrolls horizontally", async ({
  page,
  frank,
}) => {
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  await page.locator(".tblwrap").evaluate((el) => (el.scrollLeft = 300));
  // The frozen Week header stays visible with real text, not an empty
  // sticky cell — this is the exact `c.left` truthiness bug (left:0 read
  // as falsy) a real horizontal-scroll screenshot caught during this
  // build; a plain visibility check at scrollLeft 0 would have missed it.
  await expect(page.locator("th.sk1")).toHaveText("WeekNo.");
  await expect(page.locator("td.sk1")).toHaveText("12");
});

test("project calendar — hovering a creative shows the real preview popover", async ({ page, frank }) => {
  await frank.createArtworkVersion(frank.creativeId, 1, "march-hero.png");
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  // The Creative column shows the file's name, and hovering it shows the
  // preview; Post Name no longer does (direct instruction).
  await page.waitForSelector("td.skchk");
  await page.hover(".pname");
  await page.waitForTimeout(500);
  await expect(page.locator(".evpop.on")).toHaveCount(0);
  await expect(page.locator(".artname")).toHaveText("march-hero.png");
  await page.hover(".artname");
  await page.waitForSelector(".evpop.on");
  // The post alone, as its platform shows it: no stage strip and no
  // name-and-logo header above it (direct instruction, 12 Dec 2026).
  await expect(page.locator(".evpop .rv")).toHaveCount(0);
  await expect(page.locator(".evpop .pp-h")).toHaveCount(0);
  await expect(page.locator(".evpop .ig")).toBeVisible();
  await expect(page.locator(".evpop .pp-pending")).toHaveText("Not published yet");
});

test("project calendar — hover preview holds open while the pointer moves onto it", async ({
  page,
  frank,
}) => {
  await frank.createArtworkVersion(frank.creativeId, 1, "march-hero.png");
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  // Hover once the layout has settled: the staff-only select column
  // arrives a moment after the table and shifts every column, which can
  // slide the name out from under a pointer already on it.
  await page.waitForSelector("td.skchk");
  const art = page.locator(".artname").first();
  // Off to the right of a narrow viewport until scrolled to.
  await art.scrollIntoViewIfNeeded();
  const box = (await art.boundingBox())!;
  await page.mouse.move(box.x + 5, box.y + 5);
  await page.waitForSelector(".evpop.on");

  // Move onto the popover itself, the way a real pointer travels from the
  // trigger to the card — an instant hide-on-leave used to race this and
  // close the card before it could ever be reached.
  const popBox = (await page.locator(".evpop").boundingBox())!;
  await page.mouse.move(popBox.x + 20, popBox.y + 20, { steps: 10 });
  await page.waitForTimeout(300);
  await expect(page.locator(".evpop.on")).toBeVisible();
});

test("project calendar — matches the real content-planner template's default columns, less Platform", async ({
  page,
  frank,
}) => {
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  await expect(page.locator(".calbar button", { hasText: "Columns" })).toHaveText("Columns 21/33");
  for (const label of [
    "Week", "Planned Date", "Day", "Time", "Language", "Status", "Format", "Slides", "Team",
    "Post Name", "Concept", "VO", "Notes for Designer", "Creative", "Text on Image", "Thumbnail Text", "Caption/Copy", "Alt Text", "WIIFM Direction", "Internal Feedback", "Client Feedback",
  ]) {
    // Anchored at the start: a th's text is always {label}{sub} with no
    // separator, and hasText's substring match is case-insensitive, so an
    // unanchored search for e.g. "Week" also matches Day's own sub-label
    // ("Of week").
    await expect(page.locator("th", { hasText: new RegExp(`^${label}`) })).toHaveCount(1);
  }
});

test("project calendar — Post Copy cell shows the latest version, older ones on hover", async ({
  page,
  frank,
}) => {
  await frank.createCopyVersion(frank.creativeId, 1, { caption: "First draft caption" });
  await frank.createCopyVersion(frank.creativeId, 2, { caption: "Second, revised caption" });
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  // The Copy cell: the one with a version label.
  const cell = page.locator("td:has(.cc-v)").first();
  await expect(cell.locator(".cc-t")).toHaveText("Second, revised caption");
  await expect(cell.locator(".cc-n")).toHaveText("+1 earlier");

  // Earlier versions open from the "+1 earlier" label.
  await cell.locator(".cc-n").hover();
  await page.waitForSelector(".copypop.on");
  const rows = page.locator(".copypop .cp-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("V2");
  await expect(rows.nth(0)).toContainText("Latest");
  await expect(rows.nth(0)).toContainText("Second, revised caption");
  await expect(rows.nth(1)).toContainText("V1");
  await expect(rows.nth(1)).toContainText("First draft caption");
});

// A client sees the latest copy alone, as on the post's page (decided
// directly): no "+1 earlier".
test("project calendar — a client sees only the latest copy, with no earlier versions", async ({ page, frank }) => {
  await frank.createCopyVersion(frank.creativeId, 1, { caption: "First draft caption" });
  await frank.createCopyVersion(frank.creativeId, 2, { caption: "Second, revised caption" });
  await frank.loginAsClient(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");
  const cell = page.locator("td:has(.cc-v)").first();
  await expect(cell.locator(".cc-t")).toHaveText("Second, revised caption");
  await expect(cell.locator(".cc-n")).toHaveCount(0);
  await expect(page.getByText("First draft caption")).toHaveCount(0);
});

test("project calendar — resizing a column shows the Save button, Discard Changes reverts it", async ({
  page,
  frank,
}) => {
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  await expect(viewSaveSplit(page)).toHaveCount(0);
  const statusTh = page.locator("th", { hasText: "Status" });
  const originalWidth = (await statusTh.boundingBox())!.width;
  const gripBox = (await statusTh.locator(".grip").boundingBox())!;
  await page.mouse.move(gripBox.x + 3, gripBox.y + 5);
  await page.mouse.down();
  await page.mouse.move(gripBox.x + 80, gripBox.y + 5, { steps: 5 });
  await page.mouse.up();

  await expect(viewSaveSplit(page).locator(".btn.primary").first()).toHaveText("Save View");
  const resizedWidth = (await statusTh.boundingBox())!.width;
  expect(resizedWidth).toBeGreaterThan(originalWidth + 50);

  await viewSaveSplit(page).locator(".split-t").click();
  await page.click('.colpop .cpr:has-text("Discard Changes")');
  await expect(viewSaveSplit(page)).toHaveCount(0);
  const revertedWidth = (await statusTh.boundingBox())!.width;
  expect(Math.abs(revertedWidth - originalWidth)).toBeLessThan(2);
});

test("project calendar — dragging a column header reorders the table", async ({ page, frank }) => {
  // Wide enough that Concept's header is on screen to drag (it sits after
  // Caption/Copy, Text on Image and Creative since phase140).
  await page.setViewportSize({ width: 2600, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  async function headerOrder() {
    return page.locator("thead th").allTextContents();
  }
  const before = await headerOrder();
  const conceptIndex = before.findIndex((t) => t.startsWith("Concept"));
  const statusIndex = before.findIndex((t) => t.startsWith("Status"));
  expect(conceptIndex).toBeGreaterThan(statusIndex);

  const conceptTh = page.locator("th", { hasText: "Concept" });
  const statusTh = page.locator("th", { hasText: "Status" });
  const conceptBox = (await conceptTh.boundingBox())!;
  const statusBox = (await statusTh.boundingBox())!;
  await page.mouse.move(conceptBox.x + 20, conceptBox.y + 10);
  await page.mouse.down();
  await page.mouse.move(statusBox.x + 20, statusBox.y + 10, { steps: 10 });
  await page.mouse.up();

  const after = await headerOrder();
  const newConceptIndex = after.findIndex((t) => t.startsWith("Concept"));
  const newStatusIndex = after.findIndex((t) => t.startsWith("Status"));
  expect(newConceptIndex).toBeLessThan(newStatusIndex);
  await expect(viewSaveSplit(page).locator(".btn.primary").first()).toHaveText("Save View");
});

test("project calendar — hiding a column via the Columns picker also marks the view dirty", async ({
  page,
  frank,
}) => {
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  await page.click('button:has-text("Columns")');
  await page.waitForSelector(".colpop");
  await page.getByRole("checkbox", { name: /^Show Concept/ }).click();
  await page.keyboard.press("Escape");

  await expect(viewSaveSplit(page).locator(".btn.primary").first()).toHaveText("Save View");
});

test("project calendar — a post past its date is red, and Pending opens its Edit window at that field", async ({ page, frank }) => {
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Past its Planned Date, in Client Review: not live (direct instruction: red).
  // Early today, so it's past whenever this runs and in the month the
  // table opens on.
  const early = new Date();
  early.setHours(0, 1, 0, 0);
  const thisMonth = early.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const past = await frank.createCreativeAtStage(4, "Past Due Post");
  await admin.from("creatives").update({ scheduled_at: early.toISOString() }).eq("id", past);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 2600, height: 700 });
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  // A future post's date isn't red.
  await goToMonth(page, "March 2027");
  await expect(page.locator("tr[data-row]", { hasText: "E2E Test Creative" }).locator("td.sk2")).not.toHaveClass(/tlate/);
  await page.reload();
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, thisMonth);
  await page.waitForSelector("td.skchk");
  const row = page.locator("tr[data-row]", { hasText: "Past Due Post" });
  await expect(row.locator("td.sk2")).toHaveClass(/tlate/);

  // Pending is a button for the team (direct instruction): the Edit window,
  // on the table, with the cursor in the Concept.
  // Each says what it adds (direct instruction).
  await expect(row.locator(".tpending-btn")).toHaveText([
    // In the default order (phase140): Caption/Copy, Text on Image and
    // Creative, Concept, Notes, WIIFM Direction's, Alt Text, then Team.
    "Add Caption",
    "Add Text on Image",
    "Add Creative",
    "Add Concept",
    "Add Notes",
    "Add Caption",
    "Add Alt Text",
    "Add Team",
  ]);
  await row.getByRole("button", { name: "Add Concept", exact: true }).click();
  await expect(page.locator("#nbConcept")).toBeFocused();
  expect(page.url()).toContain(`/projects/${frank.projectId}`);

  // A team set: Update Team, as the Post Name's (direct instruction, 8 Dec
  // 2026), opening the window at the Team.
  await page.keyboard.press("Escape");
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("creatives").update({ lead_user_id: staffId, team_user_ids: [staffId] }).eq("id", past);
  await page.reload();
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, thisMonth);
  const team = row.locator("td", { has: page.locator(".teamcell") });
  await expect(team.locator(".lead")).toContainText(["E2E Staff"]);
  await team.getByRole("button", { name: "Update Team", exact: true }).click();
  await expect(page.locator("#nbTeam")).toBeFocused();
});

test("project calendar — a client sees Pending as words, not a button", async ({ page, frank }) => {
  await frank.loginAsClient(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");
  await expect(page.locator(".tpending").first()).toBeVisible();
  await expect(page.locator(".tpending-btn")).toHaveCount(0);
});

test("project calendar — a post's date and time change from the table", async ({ page, frank }) => {
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  const row = page.locator("tr[data-row]", { hasText: "E2E Test Creative" });
  // Click the date (direct instruction): its pickers open under it.
  await row.getByRole("button", { name: "15 Mar 27" }).click();
  const pop = page.getByRole("dialog", { name: "E2E Test Creative's Planned Date" });
  await expect(pop.getByLabel("Planned Date")).toBeFocused();
  await pop.getByLabel("Planned Date").fill("2027-03-18");
  await pop.getByLabel("Time").fill("10:15");
  await pop.getByRole("button", { name: "Save" }).click();
  await expect(pop).toHaveCount(0);
  await expect(row.locator("td.sk2")).toHaveText("18 Mar 27");
  await expect(row).toContainText("10:15");
  const { data } = await admin.from("creatives").select("scheduled_at").eq("id", frank.creativeId).single();
  const at = new Date(data!.scheduled_at as string);
  expect([at.getDate(), at.getHours(), at.getMinutes()]).toEqual([18, 10, 15]);
  // Clicking the time opens it at the time; Cancel leaves it as it was.
  await row.getByRole("button", { name: "10:15" }).click();
  const again = page.getByRole("dialog", { name: "E2E Test Creative's Planned Date" });
  await expect(again.getByLabel("Time")).toBeFocused();
  // Its dropdown opens with it, over the buttons as the browser's did;
  // Escape closes only the dropdown.
  await expect(page.locator(".caldrop.caltime")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".caldrop")).toHaveCount(0);
  await again.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog", { name: /Planned Date/ })).toHaveCount(0);
  await expect(row).toContainText("10:15");
  // Frank's own dropdowns in the app's font (direct instruction): a day
  // from the calendar, a minute from the time's columns. Escape closes only
  // the dropdown.
  await row.getByRole("button", { name: "18 Mar 27" }).click();
  const third = page.getByRole("dialog", { name: "E2E Test Creative's Planned Date" });
  const cal = page.locator(".caldrop");
  await expect(cal.locator(".cal-title")).toHaveText("Mar 2027");
  expect(await cal.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^Urbanist/);
  await cal.getByRole("button", { name: "Monday, 22 March 2027" }).click();
  await expect(cal).toHaveCount(0);
  await expect(third.getByLabel("Planned Date")).toHaveValue("2027-03-22");
  await third.getByLabel("Time").click();
  await cal.locator(".cal-col[aria-label=Minute]").getByRole("button", { name: "40", exact: true }).click();
  await expect(third.getByLabel("Time")).toHaveValue("10:40");
  await third.getByLabel("Planned Date").click();
  await expect(cal).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cal).toHaveCount(0);
  await third.getByRole("button", { name: "Save" }).click();
  await expect(third).toHaveCount(0);
  await expect(row.locator("td.sk2")).toHaveText("22 Mar 27");
  await expect(row).toContainText("10:40");
});

test("project calendar — a client's dates aren't buttons", async ({ page, frank }) => {
  await frank.loginAsClient(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await expect(page.locator("td.sk2").first()).toHaveText("15 Mar 27");
  await expect(page.locator(".tdate-btn")).toHaveCount(0);
});

test("project calendar — a filled cell's Edit opens the post at that field", async ({ page, frank }) => {
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await admin
    .from("creatives")
    .update({ format: "ig_feed", formats: ["ig_feed", "ig_reel"], concept: "A dad on the night feed.", voiceover: "It's 3am.", slide_text: ["Night feeds"] })
    .eq("id", frank.creativeId);
  await frank.createCopyVersion(frank.creativeId, 1, { caption: "Testing" });
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 2600, height: 800 });
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  const row = page.locator("tr[data-row]", { hasText: "E2E Test Creative" });
  // Post Name, Concept, VO, Text on Image and Caption/Copy (direct
  // instruction); the copy's own button just says Copy.
  // (Add Feedback, the team's in Internal Feedback, shares the look.)
  await expect(row.locator(".tedit-btn:not(.addfb-btn)")).toHaveCount(5);
  await expect(row.locator(".copychip:not(.tedit-btn)")).toHaveText(["Copy"]);
  for (const [title, field] of [
    ["Update the Post Name", "#nbName"],
    ["Update the VO", "#nbVo"],
    ["Update the Caption", '[data-focus="copy"] textarea'],
  ]) {
    await row.locator(`.tedit-btn[title="${title}"]`).click();
    await expect(page.locator(field).first()).toBeFocused();
    expect(page.url()).toContain(`/projects/${frank.projectId}`);
    await page.getByRole("button", { name: "Cancel" }).last().click();
    await expect(page.locator(".scrim")).toHaveCount(0);
  }
});

// Direct instruction: a view picked, a post opened, and back: the table is
// still on that view, not Main Table.
test("project calendar — back from a post, the table is on the view it was on", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");
  await page.click('button:has-text("Columns")');
  await page.waitForSelector(".colpop");
  await page.getByRole("checkbox", { name: /^Show Concept/ }).click();
  await page.keyboard.press("Escape");
  await page.click('.split button:has-text("Save View")');
  await page.fill("#viewName", "Kept View");
  await page.click('.scrim button:has-text("Save")');
  const kept = page.locator('.vtab[aria-selected="true"]', { hasText: "Kept View" });
  await expect(kept).toBeVisible();

  // To a post and back, by the browser's Back.
  await page.goto(`/creatives/${frank.creativeId}`);
  await page.waitForSelector(".stage-h");
  await page.goBack();
  await expect(kept).toBeVisible({ timeout: 15_000 });
  await goToMonth(page, "March 2027");
  await expect(page.locator("th", { hasText: /^Concept/ })).toHaveCount(0);

  // Coming back by a link in the same tab keeps it too; Main Table picked
  // is kept the same way.
  await page.goto(`/projects/${frank.projectId}`);
  await expect(kept).toBeVisible({ timeout: 15_000 });
  await page.locator(".vtab", { hasText: "Main" }).click();
  await page.goto(`/creatives/${frank.creativeId}`);
  await page.waitForSelector(".stage-h");
  await page.goBack();
  await expect(page.locator('.vtab[aria-selected="true"]', { hasText: "Main" })).toBeVisible({ timeout: 15_000 });
});

// Today after Calendar, and only once moved off the current month (direct
// instruction, 3 Dec 2026): on it, Today would do nothing. Table and Calendar (Week went, Table
// is the old Month) never move, whatever's picked or shown.
test("project calendar — Table, Board and Calendar, never moving; Today only away from this month", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  const bar = page.locator(".calbar");
  // Board, the team's (decided directly, 12 Dec 2026), before Calendar
  // (direct instruction, 13 Dec 2026).
  await expect(bar.locator(".tray[aria-label=View] button")).toHaveText(["Table", "Timeline", "Board", "Calendar"]);
  await expect(bar.locator(".tray[aria-label=View] button[aria-pressed=true]")).toHaveText("Table");
  const today = bar.getByRole("button", { name: "Today", exact: true });
  const month = page.locator(".calmonth");
  const now = await month.textContent();
  // From the bar's own left edge: the whole page can shift by a fraction
  // of a pixel as the month changes (the same for every item in the bar).
  const at = () =>
    bar.locator(".tray[aria-label=View]").evaluate((e) => Math.round(e.getBoundingClientRect().left - e.parentElement!.getBoundingClientRect().left));
  const x = await at();
  await expect(today).toBeHidden();
  await page.click('.calnav button[title="Next"]');
  await expect(today).toBeVisible();
  expect(await at()).toBe(x);
  // After Calendar (direct instruction).
  const switchRight = await bar.locator(".tray[aria-label=View]").evaluate((e) => e.getBoundingClientRect().right);
  expect((await today.boundingBox())!.x).toBeGreaterThan(switchRight);
  for (const mode of ["Calendar", "Board", "Table"]) {
    await bar.getByRole("button", { name: mode, exact: true }).click();
    expect(await at()).toBe(x);
  }
  await today.click();
  await expect(month).toHaveText(now ?? "");
  await expect(today).toBeHidden();
  expect(await at()).toBe(x);
  // Every month's name fits the date's room.
  const fits = await month.evaluate((e) =>
    ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].every((m) => {
      e.textContent = `${m} 2028`;
      return e.scrollWidth <= e.clientWidth;
    }),
  );
  expect(fits).toBe(true);
});

// Moving a column by its heading works as the Columns window's rows do
// (decided directly, 7 Dec 2026): the grip on hover, and a line on the
// side it lands, after the one it's over when moving right, before it when
// moving left.
test("project calendar — a column dragged by its heading lands where its line shows", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl thead th.dragcol");
  const keys = () => page.locator(".tbl thead th.dragcol").evaluateAll((ths) => ths.map((t) => (t as HTMLElement).dataset.colKey!));
  const before = await keys();
  const th = (k: string) => page.locator(`.tbl thead th[data-col-key="${k}"]`);
  const drag = async (from: string, to: string, side: "before" | "after") => {
    await th(from).hover();
    await expect(th(from).locator(".th-grip")).toHaveCSS("opacity", "1");
    const a = (await th(from).boundingBox())!;
    const b = (await th(to).boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
    await expect(th(to)).toHaveClass(new RegExp(`drop-${side}`));
    await expect(th(from)).toHaveClass(/dragging/);
    await page.mouse.up();
  };
  await drag(before[1], before[3], "after");
  let now = await keys();
  expect(now.indexOf(before[1])).toBe(now.indexOf(before[3]) + 1);
  await drag(before[4], before[0], "before");
  now = await keys();
  expect(now.indexOf(before[4])).toBe(now.indexOf(before[0]) - 1);
});

// Direct instruction, 28 Dec 2026: January's table starts with this week.
test("a project opens on next month once this week is in it, if anything is coming up", async ({ page, frank }) => {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const plan = async (at: string) => {
    const { data } = await admin.from("creatives").update({ scheduled_at: at }).eq("id", frank.creativeId).select("id");
    expect(data).toHaveLength(1);
  };
  await frank.loginAsStaff(page);
  await page.clock.setFixedTime(new Date(2026, 11, 28, 14, 51));
  const month = page.locator(".calmonth");
  const today = page.getByRole("button", { name: "Today", exact: true });

  await plan(new Date(2026, 11, 28, 18, 0).toISOString());
  await page.goto(`/projects/${frank.projectId}`);
  await expect(month).toHaveText("Jan 2027");
  await expect(page.locator(".pname")).toHaveCount(1);
  await expect(today).toHaveCount(0);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/opens-jan.png` });
  // The Board and Calendar are on it too.
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await expect(month).toHaveText("Jan 2027");
  await page.getByRole("button", { name: "Table", exact: true }).click();
  // Back to December, and Today returns.
  await page.getByRole("button", { name: /^Previous/ }).click();
  await expect(month).toHaveText("Dec 2026");
  await today.click();
  await expect(month).toHaveText("Jan 2027");

  // Nothing from today on in January's table: December.
  await plan(new Date(2026, 11, 10, 10, 0).toISOString());
  await page.reload();
  await expect(month).toHaveText("Dec 2026");
  await expect(page.locator(".pname")).toHaveCount(1);
});
