import { test, expect } from "./fixtures";

// Frank's columns only some projects have (OPT_IN_COLUMNS): Live Date and
// a Meta ad's variants, saved unticked at the end of any other.
const OPT_IN = ["liveDate", "collection", "captionA", "captionB", "captionC", "headlineA", "headlineB", "headlineC", "headlineD", "headlineE", "finalAsset", "finalThumbnail"];

test("creates a scheduled project end to end and lands on its page", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`/clients/${frank.clientId}`);
  await page.waitForSelector(".clients, .empty");

  await page.click('button:has-text("New Project")');
  await page.click('.kopt:has-text("Content Planner")');
  await page.fill("#newName", "New Project E2E — Scheduled");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Create" }).click();

  await page.waitForURL(/\/projects\/.+/);
  await expect(page.locator(".h1", { hasText: "New Project E2E — Scheduled" })).toBeVisible();
});

test("creates a continuous project with its type", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`/clients/${frank.clientId}`);
  await page.waitForSelector(".clients, .empty");

  await page.click('button:has-text("New Project")');
  // Project is first and selected to start (direct instruction).
  await expect(page.locator(".kopt").first()).toContainText("Project");
  await expect(page.locator('.kopt:has-text("One-off pieces")')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#newType")).toHaveValue("Amazon");
  await page.fill("#newName", "New Project E2E — Continuous");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Create" }).click();

  await page.waitForURL(/\/projects\/.+/);
  await expect(page.locator(".h1", { hasText: "New Project E2E — Continuous" })).toBeVisible();
});

test("missing name is caught before submit", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`/clients/${frank.clientId}`);
  await page.waitForSelector(".clients, .empty");

  await page.click('button:has-text("New Project")');
  await page.getByRole("button", { name: "Next" }).click();

  await expect(page.locator(".autherr", { hasText: "Give it a name first" })).toBeVisible();
  await expect(page.locator(".scrim")).toHaveCount(1);
});

test("a real client-role session has no New Project entry point", async ({ page, frank }) => {
  await frank.loginAsClient(page);
  await page.goto(`/clients/${frank.clientId}`);
  await page.waitForSelector(".clients, .empty");

  await expect(page.locator('button:has-text("New Project")')).toHaveCount(0);
});

// A project's columns (phase96, direct instruction): chosen in the New
// Project window's second step, all ticked to start; columns of its own
// added there or later from the Columns picker, by Owners and Admins; and
// filled in from a post's window.
test("a new project's columns: untick defaults, add its own, fill them in on a post", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("memberships").update({ role: "owner" }).eq("user_id", staffId).eq("agency_id", frank.agencyId);

  await frank.loginAsStaff(page);
  await page.goto(`/clients/${frank.clientId}`);
  await page.waitForSelector(".clients, .empty");
  await page.click('button:has-text("New Project")');
  await page.click('.kopt:has-text("Content Planner")');
  await page.fill("#newName", "Columns E2E");
  await page.getByRole("button", { name: "Next" }).click();

  // Every one of the type's columns ticked to start; the choosing is done
  // here (decided directly, 7 Dec 2026).
  const group = page.getByRole("group", { name: "Columns" });
  const boxes = group.getByRole("checkbox");
  const total = await boxes.count();
  expect(total).toBeGreaterThan(10);
  for (let i = 0; i < total; i++) await expect(boxes.nth(i)).toBeChecked();
  await page.getByLabel("Show Time").uncheck();
  // Each column's type shows beside it.
  await expect(group.locator(".coled-row", { has: page.getByLabel("Show Status") }).locator(".coled-type")).toHaveText("Stage");
  // Rename a built-in column, and drag VO above it (Caption/Copy comes
  // before VO by default since phase140).
  const copyName = page.getByLabel("Name of Caption/Copy");
  await copyName.fill("Caption");
  await copyName.press("Enter");
  await expect(page.getByLabel("Show Caption")).toBeVisible();
  const rows = group.locator(".coled-row");
  // Both in view, under the pinned heading, before the mouse goes down: a
  // drag that scrolls the list first picks up whatever row moved under it.
  const vo = rows.filter({ has: page.getByLabel("Show VO") });
  const caption = rows.filter({ has: page.getByLabel("Show Caption") });
  await vo.evaluate((el) => el.scrollIntoView({ block: "end" }));
  await expect(caption).toBeInViewport();
  const from = (await vo.locator(".coled-grip").boundingBox())!;
  const to = (await caption.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 40, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();

  // Two of its own: Cover Words, shown; Shoot Date, hidden.
  await page.getByRole("button", { name: "+ Add Column" }).click();
  await page.getByLabel("Column name").fill("Cover Words");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "+ Add Column" }).click();
  await page.getByLabel("Column name").fill("Shoot Date");
  await page.getByLabel("What it records").selectOption("date");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel("Show Shoot Date").uncheck();
  await page.getByRole("button", { name: "Create" }).click();
  await page.waitForURL(/\/projects\/.+/);

  const projectId = page.url().split("/projects/")[1].split(/[?#]/)[0];
  const { data: cols } = await admin.from("custom_columns").select("id, label, type").eq("project_id", projectId).order("position");
  expect(cols!.map((c) => [c.label, c.type])).toEqual([["Cover Words", "text"], ["Shoot Date", "date"]]);
  const shoot = cols!.find((c) => c.label === "Shoot Date")!;
  const { data: proj } = await admin.from("projects").select("default_hidden_columns, default_column_order, column_labels").eq("id", projectId).single();
  // What was unticked.
  // Live Date, only some projects' (phase208), saved unticked too, as is
  // Collection.
  expect(proj!.default_hidden_columns.sort()).toEqual(
    ["liveDate", "captionA", "captionB", "captionC", "headlineA", "headlineB", "headlineC", "headlineD", "headlineE", "finalAsset", "finalThumbnail", "collection", "time", `cx:${shoot.id}`].sort(),
  );
  expect(proj!.column_labels).toEqual({ postCopy: "Caption" });
  const order = proj!.default_column_order as string[];
  expect(order.indexOf("voiceover")).toBe(order.indexOf("postCopy") - 1);
  // Its own columns last, before Live Date and the variants, saved
  // unticked at the end (phase208, phase209).
  const ownOrder = proj!.default_column_order.filter((k: string) => !OPT_IN.includes(k));
  expect(proj!.default_column_order.slice(-OPT_IN.length)).toEqual(OPT_IN);
  expect(ownOrder.slice(-2)).toEqual(cols!.map((c) => `cx:${c.id}`));
  // The table starts as set: Caption renamed, VO above it; Time hidden.
  await page.waitForSelector(".tbl, .empty");

  // Later, from the table's Columns picker: a Large Text column.
  await page.getByRole("button", { name: /^Columns/ }).click();
  const pop = page.locator(".colpop");
  await pop.getByRole("button", { name: "+ Add Column" }).click();
  await pop.getByLabel("Column name").fill("Long Notes");
  await pop.getByLabel("What it records").selectOption("long_text");
  await pop.getByRole("button", { name: "Add", exact: true }).click();
  await expect
    .poll(async () => (await admin.from("custom_columns").select("type").eq("project_id", projectId).eq("label", "Long Notes").maybeSingle()).data?.type, { timeout: 15_000 })
    .toBe("long_text");
  // Renaming there changes the project's column; dragging reorders the table.
  const thumbName = pop.getByLabel("Name of Cover Words");
  await thumbName.fill("Cover Text");
  await thumbName.press("Enter");
  await expect.poll(async () => (await admin.from("custom_columns").select("label").eq("id", cols![0].id).single()).data?.label).toBe("Cover Text");
  // Escape puts a name back and leaves the picker open.
  const renamed = pop.getByLabel("Name of Cover Text");
  await renamed.fill("Not this");
  await renamed.press("Escape");
  await expect(renamed).toHaveValue("Cover Text");
  const popRows = pop.locator(".coled-row");
  // Live Date and the variants, saved unticked at the end (phase208,
  // phase209), left aside here.
  const optInNames = ["Live Date", "Collection", "Caption A", "Caption B", "Caption C", "Headline A", "Headline B", "Headline C", "Headline D", "Headline E", "Final Asset", "Final Thumbnail"];
  const names = async () =>
    (await popRows.locator(".coled-name").evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value || e.textContent))).filter((n) => !optInNames.includes(n ?? ""));
  await expect.poll(async () => (await names()).slice(-3)).toEqual(["Cover Text", "Shoot Date", "Long Notes"]);
  await popRows.filter({ has: page.getByLabel("Show Shoot Date") }).locator(".coled-grip").dragTo(popRows.filter({ has: page.getByLabel("Show Cover Text") }));
  await expect.poll(async () => (await names()).slice(-3)).toEqual(["Shoot Date", "Cover Text", "Long Notes"]);
  // Escape didn't save the discarded name, even once the field lost focus.
  expect((await admin.from("custom_columns").select("label").eq("id", cols![0].id).single()).data?.label).toBe("Cover Text");

  // A User can't add one (the database refuses).
  await admin.from("memberships").update({ role: "user" }).eq("user_id", staffId).eq("agency_id", frank.agencyId);
  const u = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await u.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const refused = await u.from("custom_columns").insert({ project_id: projectId, key: "x", label: "By a User", type: "text" }).select("id");
  expect(refused.error).not.toBeNull();
});


// A Paid Campaign planner starts from its own columns (decided directly,
// 4 Dec 2026; since phase196 its type's defaults, seeded with these):
// Frank's own where they fit
// (Post Name as Ad Name, Caption/Copy as Ad Copy), the rest its own;
// switching the type back starts over from the Social Media ones.
test("a Paid Campaign planner starts from its own columns", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  await frank.loginAsStaff(page);
  await page.goto(`/clients/${frank.clientId}`);
  await page.waitForSelector(".clients, .empty");
  await page.click('button:has-text("New Project")');
  await page.click('.kopt:has-text("Content Planner")');
  await page.fill("#newName", "Paid E2E");
  await page.locator("#newType").selectOption("Paid Campaign");
  await page.getByRole("button", { name: "Next" }).click();

  const group = page.getByRole("group", { name: "Columns" });
  const shown = async () =>
    group.locator(".coled-row").evaluateAll((rows) =>
      rows
        .filter((r) => (r.querySelector("input[type=checkbox]") as HTMLInputElement | null)?.checked)
        .map((r) => (r.querySelector("input[aria-label^='Name of']") as HTMLInputElement | null)?.value ?? ""),
    );
  // Its columns in its order, every one ticked to start (7 Dec 2026).
  // Since 11 Dec 2026 (phase208, phase209): Live Date and Language first,
  // a Meta ad's Caption A–C and Headline A–E in place of Headline and Ad
  // Copy, Time, Slides, Thumbnail Text and Alt Text out, Team kept, names
  // as they were.
  expect(await shown()).toEqual([
    "Live Date", "Language", "Product", "Ad Name", "Principles", "TG", "Objective", "Funnel", "Format", "Status",
    "Creative", "Concept", "Notes for Designer", "VO", "Text on Image",
    "Caption A", "Caption B", "Caption C", "Headline A", "Headline B", "Headline C", "Headline D", "Headline E",
    "WIIFM Direction", "Internal Feedback", "Client Feedback", "Team",
  ]);
  // Several Principles at once (decided directly, 11 Dec 2026); TG a large box.
  await expect(group.locator(".coled-row", { has: page.getByLabel("Show Principles") }).locator(".coled-type")).toHaveText("Multiple Choice");
  await expect(group.locator(".coled-row", { has: page.getByLabel("Show TG") }).locator(".coled-type")).toHaveText("Large Text");

  // Back to Social Media: its own columns again.
  await page.getByRole("button", { name: "Back" }).click();
  await page.locator("#newType").selectOption("Social Media");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByLabel("Show Product")).toHaveCount(0);
  await expect(page.getByLabel("Show Post Name")).toBeChecked();
  await page.getByRole("button", { name: "Back" }).click();
  await page.locator("#newType").selectOption("Paid Campaign");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await page.waitForURL(/\/projects\/.+/);

  const projectId = page.url().split("/projects/")[1].split(/[?#]/)[0];
  const { data: cols } = await admin.from("custom_columns").select("id, label, type, options").eq("project_id", projectId).order("position");
  expect(cols!.map((c) => [c.label, c.type])).toEqual([
    ["Product", "text"], ["Principles", "multi_select"], ["TG", "long_text"], ["Objective", "dropdown"], ["Funnel", "dropdown"],
  ]);
  // The agency's own list, in its order (decided directly, 15 Dec 2026).
  expect((cols!.find((c) => c.label === "Principles")!.options as { label: string }[]).map((o) => o.label)).toEqual([
    "The Fear Factor", "Ego Morphing", "Transfer", "The Bandwagon Effect", "The Means-End Chain", "The Transtheoretical Model",
    "The Inoculation Theory", "Belief Re-ranking", "Elaboration Likelihood Model", "The 6 Weapons of Influence", "Message Organization",
    "Examples V Statistics", "Message Sideness", "Repetition and Redundancy", "Rhetorical Questions", "Evidence", "Heuristics",
  ]);
  const { data: proj } = await admin.from("projects").select("type, column_labels").eq("id", projectId).single();
  expect(proj).toEqual({ type: "Paid Campaign", column_labels: { creative: "Ad Name" } });

  // The table's headings, in that order after Week, Planned Date and Day.
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: post } = await admin
    .from("creatives")
    .insert({ project_id: projectId, name: "Paid Post E2E", format: "meta_feed", formats: ["meta_feed"], scheduled_at: new Date().toISOString(), created_by: staffId })
    .select("id")
    .single();
  await page.reload();
  await page.waitForSelector(".tbl");
  const heads = (await page.locator(".tbl thead th").allTextContents()).map((t) => t.trim()).filter(Boolean);
  expect(heads.map((h) => h.split(/(?<=[a-z])(?=[A-Z])/)[0])).toEqual(expect.arrayContaining(["Product", "Principles", "TG", "Objective", "Funnel"]));
  const at = (name: string) => heads.findIndex((h) => h.startsWith(name));
  expect(at("Language")).toBeLessThan(at("Product"));
  expect(at("Product")).toBeLessThan(at("Ad Name"));
  expect(at("Funnel")).toBeLessThan(at("Format"));
  expect(at("Text on Image")).toBeLessThan(at("Caption A"));
  expect(at("Caption C")).toBeLessThan(at("Headline A"));
  expect(at("Headline E")).toBeLessThan(at("WIIFM Direction"));
  // The post's window says what the table does: Ad Name, Caption A…; the
  // planner's own fields in its Details, after the name, in the table's
  // order (decided directly), and no Other Fields left.
  await page.goto(`/creatives/${post!.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.locator('label[for="nbName"]')).toHaveText("Ad Name");
  const labels = (await page.locator(".modal .mtabbody .field > label").allTextContents()).map((t) => t.trim());
  const from = labels.indexOf("Ad Name");
  expect(labels.slice(from, from + 7).map((l) => l.split(" (")[0])).toEqual(["Ad Name", "Product", "Principles", "TG", "Objective", "Funnel", "Format"]);
  await expect(page.locator(".modal")).not.toContainText("Other Fields");
  await expect(page.locator(".modal")).not.toContainText("Project Fields");
  await page.getByRole("tab", { name: "Content" }).click();
  await expect(page.locator(".modal .msection-h", { hasText: "Copy" })).toBeVisible();
  // One caption and one headline to start (phase226).
  await expect(page.locator('.modal [data-copy-field="primary"] > label')).toHaveText("Caption A");
  await expect(page.locator('.modal [data-copy-field="primary_b"]')).toHaveCount(0);
  // Its posts are offered ad formats alone (decided directly, 11 Dec 2026).
  await page.getByRole("tab", { name: "Brief" }).click();
  await page.click("#nbFmt");
  // Under their platforms (decided directly, 12 Dec 2026).
  const formatGroups = page.getByRole("dialog", { name: "Formats" }).locator('[role="group"]');
  await expect(formatGroups).toHaveCount(3);
  expect(await formatGroups.evaluateAll((g) => g.map((e) => e.getAttribute("aria-label")))).toEqual(["Meta", "Google", "LinkedIn"]);
  await page.keyboard.press("Escape");
  // Principles: several ticked, kept as the list ticked.
  const principles = page.locator('.modal [role="group"][aria-label="Principles"]');
  await principles.getByRole("button", { name: "Evidence" }).click();
  await principles.getByRole("button", { name: "Transfer" }).click();
  await expect(principles.locator('[aria-pressed="true"]')).toHaveText(["Transfer", "Evidence"]);
  await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
  await expect
    .poll(async () => Object.values((await admin.from("creatives").select("cx").eq("id", post!.id).single()).data!.cx ?? {}).find(Array.isArray))
    .toEqual(["evidence", "transfer"]);
});

// A User who can create a project sets up its columns too (phase225,
// reported directly 17 Dec 2026: Oshin's Paid Campaign planner was made,
// then "new row violates row-level security policy for table
// custom_columns"). Once, while it's new: changing them later stays with
// admins and owners.
test("a User creates a Paid Campaign planner with its own columns, set up once", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  // A User given the client, as Oshin has Magic Sparkles.
  const { data: m } = await admin
    .from("memberships")
    .update({ role: "user" })
    .eq("user_id", staffId)
    .eq("agency_id", frank.agencyId)
    .is("client_id", null)
    .select("id, role")
    .single();
  expect(m!.role).toBe("user");
  const { error: accessError } = await admin.from("staff_client_access").insert({ membership_id: m!.id, client_id: frank.clientId });
  if (accessError) throw accessError;

  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/clients/${frank.clientId}`);
  await page.waitForSelector(".clients, .empty");
  await page.click('button:has-text("New Project")');
  await page.click('.kopt:has-text("Content Planner")');
  await page.fill("#newName", "A User's Planner");
  await page.locator("#newType").selectOption("Paid Campaign");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await page.waitForURL(/\/projects\/.+/, { timeout: 20_000 });
  await expect(page.locator(".modal .autherr")).toHaveCount(0);

  const projectId = page.url().split("/projects/")[1].split(/[?#]/)[0];
  const { data: cols } = await admin.from("custom_columns").select("id, label").eq("project_id", projectId).order("position");
  expect(cols!.map((c) => c.label)).toEqual(["Product", "Principles", "TG", "Objective", "Funnel"]);
  const { data: proj } = await admin.from("projects").select("default_column_order, column_labels").eq("id", projectId).single();
  expect(proj!.default_column_order).toContain(`cx:${cols![0].id}`);
  expect(proj!.column_labels).toEqual({ creative: "Ad Name" });

  // Not again, and not a column of their own straight in.
  const user = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await user.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const again = await user.rpc("set_up_new_project_columns", { p_project_id: projectId, p_columns: {}, p_order: [], p_hidden: [], p_labels: {} });
  expect(again.error?.message).toContain("already set up");
  const direct = await user.from("custom_columns").insert({ project_id: projectId, key: "extra_x", label: "Extra", type: "text", position: 9 }).select("id");
  expect(direct.error?.message).toContain("row-level security");
  expect((await admin.from("custom_columns").select("id").eq("project_id", projectId)).data).toHaveLength(5);
  // Nor its column order afterwards: still the admins'.
  const reorder = await user.from("projects").update({ default_column_order: ["creative"] }).eq("id", projectId).select("id");
  expect(reorder.error?.message).toContain("Only Owners and Admins can change a project's details");
});
