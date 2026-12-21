import { createClient } from "@supabase/supabase-js";
import { test, expect, goToMonth, chooseFormat, showStatuses } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// The saved-view Save button is a .split; so, now, is New Post's — this is
// the one that saves the view.
function viewSaveSplit(page: import("@playwright/test").Page) {
  return page.locator(".split", { hasText: "Save View" });
}

// ContinuousCalendarTable — a copy of ProjectCalendarTable/project-calendar
// .spec.ts's own coverage, scoped to what's genuinely new or different here:
// the content-planner template with the New Post window's own names, the
// cx-jsonb-backed built-ins (Notes for Designer and Principles), the real copy versions, due_on-driven grouping in place of
// scheduled_at, and calendar_views now being scoped per table_type. Drag-
// resize/reorder/Columns-picker mechanics are verbatim-copied code already
// covered by project-calendar.spec.ts, so get one combined check here
// rather than the full matrix again.

// A row's cell under the column headed `label`, wherever that column is.
async function cellUnder(page: import("@playwright/test").Page, rowText: string, label: string) {
  // Once the page knows who's looking: the team's own columns (the
  // checkbox, VO, Notes for Designer) come in then, moving the rest along.
  if (!(await page.locator("th", { hasText: /^Notes for Designer/ }).count())) {
    await page.locator("tr[data-row] td input[type=checkbox]").first().waitFor({ timeout: 10_000 }).catch(() => {});
  }
  const index = await page.locator("thead tr").first().evaluate((tr, l) => {
    const name = (th: Element) => {
      const copy = th.cloneNode(true) as HTMLElement;
      copy.querySelectorAll("small").forEach((x) => x.remove());
      return (copy.textContent ?? "").trim();
    };
    return [...tr.querySelectorAll(":scope > th")].findIndex((th) => name(th) === l);
  }, label);
  expect(index, `a column headed ${label}`).toBeGreaterThan(-1);
  return page.locator("tr[data-row]", { hasText: rowText }).locator("td").nth(index);
}

test("continuous calendar — the template's columns, named as in the New Post window", async ({ page, frank }) => {
  const projectId = await frank.createContinuousProject();
  await frank.createContinuousCreative(projectId, { dueOn: "2027-03-15" });
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  // The default order (decided directly, phase140): Due Date, Publish
  // Date, then the rest; every column shows on a project that hides none.
  // Destination, Funnel, TG and Final Creative gone.
  await expect(page.locator(".calbar button", { hasText: "Columns" })).toHaveText("Columns 20/20");
  // Each heading's name, without its <small> subtitle.
  const headings = await page.locator("thead tr").first().locator("th").evaluateAll((ths) =>
    ths
      .map((th) => {
        const copy = th.cloneNode(true) as HTMLElement;
        copy.querySelectorAll("small").forEach((x) => x.remove());
        return (copy.textContent ?? "").trim();
      })
      .filter(Boolean),
  );
  expect(headings).toEqual([
    // Thumbnail Text after Text on Image (direct instruction, 9 Dec 2026).
    "Due Date", "Planned Date", "Language", "Asset Name", "Format", "Copy", "Text on Image", "Thumbnail Text", "Creative", "Status", "Team",
    // The feedback columns last (direct instruction, 21 Dec 2026).
    "Concept", "Slides", "VO", "Notes for Designer", "Alt Text", "WIIFM Direction", "Principles", "Internal Feedback", "Client Feedback",
  ]);
});

test("continuous calendar — Notes for Designer persist", async ({ page, frank }) => {
  const projectId = await frank.createContinuousProject();
  await frank.createContinuousCreative(projectId, { name: "Chip Test Creative", dueOn: "2027-03-15" });
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  // Never edited in the cell (direct instruction): its Add opens the
  // post's window at the notes, and the table shows them once saved,
  // without a reload.
  const row = page.locator("tr[data-row]", { hasText: "Chip Test Creative" });
  // (Language's own dropdown aside, phase187: picked in the table by direction.)
  await expect(row.locator("textarea, input:not([type=checkbox]), select:not(.tlang)")).toHaveCount(0);
  await row.getByRole("button", { name: "Add Notes" }).click();
  await expect(page.locator("#nbNotes")).toBeFocused({ timeout: 15_000 });
  await page.locator("#nbNotes").fill("Keep the logo top left");
  // Saved on their own, as a version (phase117).
  await page.getByRole("button", { name: "Save Notes V1" }).click();
  await expect(page.getByText("Saved as V1.")).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press("Escape");
  await expect(row).toContainText("Keep the logo top left", { timeout: 10_000 });
  await expect(row.locator(".cc-v", { hasText: "V1" })).toBeVisible();
  await expect(row.getByRole("button", { name: "Add Notes" })).toHaveCount(0);
  await page.reload();
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");
  await expect(page.locator("tr[data-row]", { hasText: "Chip Test Creative" })).toContainText("Keep the logo top left");
});

test("continuous calendar — Format, Text on Image and Copy come from the post itself", async ({ page, frank }) => {
  const projectId = await frank.createContinuousProject();
  const id = await frank.createContinuousCreative(projectId, { name: "Copy Test Creative", dueOn: "2027-03-15" });
  await frank.createCopyVersion(id, 1, { caption: "First caption" });
  await frank.createCopyVersion(id, 2, { caption: "Second caption" });
  // Text on Image is on the post itself (phase57), not in the versions.
  await admin.from("creatives").update({ slide_text: ["On the artwork"] }).eq("id", id);
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  // Format, Text on Image (no versions), Copy: the latest version, older
  // on hover.
  const format = await cellUnder(page, "Copy Test Creative", "Format");
  const textOnImage = await cellUnder(page, "Copy Test Creative", "Text on Image");
  const copy = await cellUnder(page, "Copy Test Creative", "Copy");
  await expect(format).toHaveText("Instagram Post");
  // The text, then its Edit (direct instruction).
  await expect(textOnImage.locator(".cc-t")).toHaveText("On the artwork");
  await expect(textOnImage.locator(".tedit-btn")).toHaveText("Update Text on Image");
  await expect(copy).toContainText("Second caption");
  await expect(copy).toContainText("+1 earlier");
  await copy.locator(".cc-n").hover();
  await expect(page.locator(".copypop")).toContainText("First caption");
  // Nothing to type into: the copy is written in the post's own window.
  await expect(copy.locator("textarea")).toHaveCount(0);
});

test("continuous calendar — status filter narrows the visible rows", async ({ page, frank }) => {
  // Wide enough for the filters themselves (below 1,600px they're in
  // the Filters button, narrow-window.spec.ts).
  await page.setViewportSize({ width: 1680, height: 900 });
  const projectId = await frank.createContinuousProject();
  await frank.createContinuousCreative(projectId, { name: "Client Review Creative", dueOn: "2027-03-15", stage: 4 });
  await frank.createContinuousCreative(projectId, { name: "Concept Stage Creative", dueOn: "2027-03-15", stage: 1 });
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");
  await expect(page.locator(".pname", { hasText: "Concept Stage Creative" })).toBeVisible();

  await showStatuses(page, ["4. Client Review"]);
  await expect(page.locator(".pname", { hasText: "Concept Stage Creative" })).toHaveCount(0);
  await expect(page.locator(".pname", { hasText: "Client Review Creative" })).toBeVisible();
});

test("continuous calendar — Calendar mode renders the day grid from due_on", async ({ page, frank }) => {
  const projectId = await frank.createContinuousProject();
  await frank.createContinuousCreative(projectId, { name: "Grid Test Creative", dueOn: "2027-03-15" });
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  await page.click('button[aria-pressed]:has-text("Calendar")');
  await page.waitForSelector(".calgrid");
  await expect(page.locator(".ev", { hasText: "Grid Test Creative" })).toBeVisible();
});

test("continuous calendar — jumps to the month of a newly created brief", async ({ page, frank }) => {
  const projectId = await frank.createContinuousProject();
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${projectId}`);
  await page.waitForSelector(".tblwrap, .empty");

  await page.getByRole("button", { name: "New Asset", exact: true }).click();
  await page.fill("#nbName", "Continuous Calendar Jump E2E");
  await page.fill("#nbDue", "2027-06-10");
  await chooseFormat(page, "A+ Content Module");
  await page.click('button:has-text("Create Asset")');

  await expect(page.locator(".calmonth")).toHaveText("Jun 2027");
  await expect(page.locator(".pname", { hasText: "Continuous Calendar Jump E2E" })).toBeVisible();
});

test("continuous calendar — resizing a column marks the view dirty, Discard Changes reverts it", async ({
  page,
  frank,
}) => {
  const projectId = await frank.createContinuousProject();
  await frank.createContinuousCreative(projectId, { dueOn: "2027-03-15" });
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  await expect(viewSaveSplit(page)).toHaveCount(0);
  const statusTh = page.locator("th", { hasText: "Status" });
  // Further right since Format, Slides and Lead joined: in view first.
  await statusTh.scrollIntoViewIfNeeded();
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
});

test("continuous calendar — saved views are scoped separately from Scheduled's own", async ({ page, frank }) => {
  const projectId = await frank.createContinuousProject();
  await frank.createContinuousCreative(projectId, { dueOn: "2027-03-15" });
  await frank.loginAsStaff(page);

  // Save a view from the continuous table.
  await page.goto(`/projects/${projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");
  await page.click('button:has-text("Columns")');
  await page.waitForSelector(".colpop");
  await page.getByRole("checkbox", { name: /^Show Principles/ }).click();
  await page.keyboard.press("Escape");
  await page.click('.split button:has-text("Save View")');
  await page.fill("#viewName", "Continuous-Only View");
  // Scoped to the modal — the toolbar's own "Save View" trigger
  // button (still visible behind it) also matches a plain :has-text("Save").
  await page.click('.scrim button:has-text("Save")');
  await expect(page.locator(".vtab", { hasText: "Continuous-Only View" })).toBeVisible();

  // The Scheduled table's own tabs must not show it.
  await page.goto(`/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await expect(page.locator(".vtab", { hasText: "Continuous-Only View" })).toHaveCount(0);
});

test("a real client-role session sees the continuous table read-only", async ({ page, frank }) => {
  const projectId = await frank.createContinuousProject();
  await frank.createContinuousCreative(projectId, { name: "Client View Creative", dueOn: "2027-03-15" });
  await frank.loginAsClient(page);
  await page.goto(`/projects/${projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");

  await expect(page.getByRole("button", { name: "New Post", exact: true })).toHaveCount(0);
  const row = page.locator("tr[data-row]", { hasText: "Client View Creative" });
  // Nothing to edit and no Add or Edit buttons (Notes for Designer and
  // Principles are the team's to fill, in the post's window).
  // (Language's own dropdown aside, phase187: picked in the table by direction.)
  // Their Client Feedback's own box aside (as on the planner's table).
  await expect(row.locator(":is(textarea, input:not([type=checkbox]), select:not(.tlang)):not(.fb-write *)")).toHaveCount(0);
  await expect(row.locator(".fb-write textarea, .fb-write input")).toHaveCount(1);
  // Bar Add Feedback in their own Client Feedback (direct instruction,
  // 21 Dec 2026), while the post is in Concept or Client Review.
  await expect(row.locator(".tpending-btn, .tedit-btn")).toHaveText(["Add Feedback"]);
  // Notes for Designer is the team's (phase112): no column for a client.
  await expect(page.locator("th", { hasText: /^Notes for Designer/ })).toHaveCount(0);
  // VO is the team's (phase88): no column for a client.
  await expect(page.locator("th", { hasText: /^VO/ })).toHaveCount(0);
  // Client Feedback is theirs; Internal Feedback the team's (direct
  // instruction, 21 Dec 2026).
  await expect(page.locator('th[data-col-key="clientFeedback"]')).toHaveCount(1);
  await expect(page.locator('th[data-col-key="internalFeedback"]')).toHaveCount(0);
});

// A project's own column is as wide as its heading and its button
// (reported directly, 21 Dec 2026: "Add Text on Image (Italian)" was cut
// off in a 140px column).
test("a project's own column fits its heading and its button", async ({ page, frank }) => {
  const projectId = await frank.createContinuousProject();
  await frank.createContinuousCreative(projectId, { name: "Fit Creative", dueOn: "2027-03-15" });
  const { error } = await admin
    .from("custom_columns")
    .insert({ project_id: projectId, key: "text_on_image_italian_x", label: "Text on Image (Italian)", type: "long_text", position: 0 });
  if (error) throw error;
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  const th = page.locator(".tbl thead th", { hasText: "Text on Image (Italian)" });
  await expect(th).toBeVisible();
  // Nothing in the heading runs past its edge.
  await expect.poll(() => th.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  // Nor the cell's button.
  const index = await th.evaluate((e) => [...e.parentElement!.children].indexOf(e));
  const cell = page.locator("tr[data-row]", { hasText: "Fit Creative" }).locator("td").nth(index);
  const button = cell.locator("button").first();
  await expect(button).toBeVisible();
  const [b, c] = [(await button.boundingBox())!, (await cell.boundingBox())!];
  expect(b.x + b.width).toBeLessThanOrEqual(c.x + c.width);
});

// The same for a content planner's table (direct instruction).
test("continuous calendar — back from a post, the table is on the view it was on", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const projectId = await frank.createContinuousProject();
  const creativeId = await frank.createContinuousCreative(projectId, { dueOn: "2027-03-15" });
  await frank.loginAsStaff(page);
  await page.goto(`/projects/${projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await goToMonth(page, "March 2027");
  await page.waitForSelector(".tbl");
  await page.click('button:has-text("Columns")');
  await page.waitForSelector(".colpop");
  await page.getByRole("checkbox", { name: /^Show Principles/ }).click();
  await page.keyboard.press("Escape");
  await page.click('.split button:has-text("Save View")');
  await page.fill("#viewName", "Planner Kept View");
  await page.click('.scrim button:has-text("Save")');
  const kept = page.locator('.vtab[aria-selected="true"]', { hasText: "Planner Kept View" });
  await expect(kept).toBeVisible();
  await page.goto(`/creatives/${creativeId}`);
  await page.waitForSelector(".stage-h");
  await page.goBack();
  await expect(kept).toBeVisible({ timeout: 15_000 });
});
