import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Workspace Settings → General → Project Types (phase196, decided directly
// 6 Dec 2026): the workspace's own types under each kind, added, renamed
// (renaming its projects' type too), reordered and removed by Owners and
// Admins, each with the columns a new project of it starts from. Projects
// already made keep their own columns.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("an Admin sets up a type and its columns, and a new project starts from them", async ({ page, frank }) => {
  test.setTimeout(120_000);
  // The fixture's planner as a Launch, for the rename.
  await admin.from("projects").update({ type: "Launch" }).eq("id", frank.projectId);

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/general/project-types`);
  // Called Column Management (direct instruction, 7 Dec 2026).
  await expect(page.getByRole("heading", { name: "Column Management" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("link", { name: "Column Management" })).toBeVisible();
  const planner = page.getByRole("group", { name: "Content Planner" });
  const project = page.getByRole("group", { name: "Project", exact: true });
  // Every workspace starts with the types it had.
  const names = (g: typeof planner) => g.locator(".ptype-row input.ps-name").evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  await expect.poll(() => names(planner), { timeout: 20_000 }).toEqual(["Social Media", "Paid Campaign", "Launch", "Other"]);
  expect(await names(project)).toEqual(["Amazon", "Web", "Email", "Print and Events", "Other"]);
  await expect(planner.locator(".ptype-row", { has: page.getByLabel("Name of Paid Campaign") }).locator(".ptype-cols")).toHaveText("27 columns, 5 of its own");
  await expect(planner.locator(".ptype-row", { has: page.getByLabel("Name of Social Media") }).locator(".ptype-cols")).toHaveText("18 columns");

  // Added, then moved up above Other.
  await planner.getByRole("button", { name: "Add Type" }).click();
  await page.getByLabel("New Content Planner type").fill("Influencer");
  await page.getByLabel("New Content Planner type").press("Enter");
  await expect.poll(() => names(planner)).toEqual(["Social Media", "Paid Campaign", "Launch", "Other", "Influencer"]);
  await page.getByRole("button", { name: "Move Influencer up" }).click();
  await expect.poll(() => names(planner)).toEqual(["Social Media", "Paid Campaign", "Launch", "Influencer", "Other"]);
  // A name already taken under that kind is said plainly.
  await planner.getByRole("button", { name: "Add Type" }).click();
  await page.getByLabel("New Content Planner type").fill("social media");
  await page.getByLabel("New Content Planner type").press("Enter");
  await expect(page.locator(".autherr")).toHaveText("There's already a type with that name.");
  await page.getByLabel("New Content Planner type").press("Escape");

  // Renamed: its projects follow.
  await page.getByLabel("Name of Launch").fill("Product Launch");
  await page.getByLabel("Name of Launch").press("Enter");
  await expect.poll(async () => (await admin.from("projects").select("type").eq("id", frank.projectId).single()).data!.type).toBe("Product Launch");
  // It says it's saved (direct instruction, 7 Dec 2026).
  await expect(planner.locator(".ptype-row", { has: page.getByLabel("Name of Product Launch") }).locator(".saved-tick")).toHaveText("Saved");

  // Influencer's columns, names only (decided directly, 7 Dec 2026): Post
  // Name renamed, Format and Slides taken out (Slides added back), a
  // column of its own.
  await page.getByRole("button", { name: "Columns of Influencer" }).click();
  const win = page.getByRole("dialog", { name: "Influencer columns" });
  await expect(win.getByRole("checkbox")).toHaveCount(0);
  // Dragging a row shows the line on the side it lands: below a row when
  // moving down, above it moving up (as a table's headings, 7 Dec 2026).
  const rows = win.locator(".coled-row");
  const dt = await page.evaluateHandle(() => new DataTransfer());
  await rows.nth(1).dispatchEvent("dragstart", { dataTransfer: dt });
  await rows.nth(3).dispatchEvent("dragover", { dataTransfer: dt });
  await expect(rows.nth(3)).toHaveClass(/over after/);
  await rows.nth(0).dispatchEvent("dragover", { dataTransfer: dt });
  await expect(rows.nth(0)).toHaveClass(/over before/);
  await rows.nth(0).dispatchEvent("dragend", { dataTransfer: dt });
  await win.getByLabel("Name of Post Name").fill("Creator Post");
  await win.getByLabel("Name of Post Name").press("Enter");
  await win.getByRole("button", { name: "Remove Format" }).click();
  await win.getByRole("button", { name: "Remove Slides" }).click();
  await win.getByRole("group", { name: "Taken out" }).getByRole("button", { name: "Slides" }).click();
  // Live Date is only some types' (phase208): taken out, to add back.
  await expect(win.getByRole("group", { name: "Taken out" }).getByRole("button")).toHaveText([
    "Live Date", "Collection", "Caption A", "Caption B", "Caption C", "Headline A", "Headline B", "Headline C", "Headline D", "Headline E", "Final Asset", "Final Thumbnail", "Format",
  ]);
  await win.getByRole("button", { name: "Add Column" }).click();
  await win.getByLabel("Column name").fill("Handle");
  await win.getByRole("button", { name: "Add", exact: true }).click();
  await win.getByRole("button", { name: "Save" }).click();
  await expect(win).toHaveCount(0);
  await expect(planner.locator(".ptype-row", { has: page.getByLabel("Name of Influencer") }).locator(".ptype-cols")).toHaveText("18 columns, 1 of its own");

  // Other removed from the list.
  await page.getByRole("button", { name: "Remove Other" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect.poll(() => names(planner)).toEqual(["Social Media", "Paid Campaign", "Product Launch", "Influencer"]);

  // A new Influencer planner starts from them.
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  await page.click('button:has-text("New Project")');
  await page.click('.kopt:has-text("Content Planner")');
  await expect.poll(() => page.locator("#newType option").allTextContents()).toEqual(["Social Media", "Paid Campaign", "Product Launch", "Influencer"]);
  await page.fill("#newName", "Influencer E2E");
  await page.locator("#newType").selectOption("Influencer");
  await page.getByRole("button", { name: "Next" }).click();
  // Every one ticked; Format not offered.
  await expect(page.getByLabel("Name of Creator Post")).toBeVisible();
  await expect(page.getByLabel("Show Format")).toHaveCount(0);
  await expect(page.getByLabel("Show Handle")).toBeChecked();
  await expect(page.getByLabel("Show Slides")).toBeChecked();
  await page.getByLabel("Show Time").uncheck();
  await page.getByRole("button", { name: "Create" }).click();
  await page.waitForURL(/\/projects\/.+/);
  const projectId = page.url().split("/projects/")[1].split(/[?#]/)[0];
  const { data: made } = await admin.from("projects").select("type, column_labels, default_hidden_columns").eq("id", projectId).single();
  expect(made!.type).toBe("Influencer");
  expect(made!.column_labels).toEqual({ creative: "Creator Post" });
  // Time unticked here; Format, taken out of the type, kept unticked for the table's picker.
  // Live Date and a Meta ad's variants taken out of the type, so saved
  // unticked (phase208, phase209).
  expect([...made!.default_hidden_columns].sort()).toEqual(
    ["liveDate", "time", "type", "collection", "captionA", "captionB", "captionC", "headlineA", "headlineB", "headlineC", "headlineD", "headlineE", "finalAsset", "finalThumbnail"].sort(),
  );
  const { data: cols } = await admin.from("custom_columns").select("label, type").eq("project_id", projectId);
  expect(cols).toEqual([{ label: "Handle", type: "text" }]);

  // The type's columns changed again: the project made keeps its own.
  await page.goto(`${APP_URL}/settings/general/project-types`);
  await page.getByRole("button", { name: "Columns of Influencer" }).click();
  const win2 = page.getByRole("dialog", { name: "Influencer columns" });
  await win2.getByRole("group", { name: "Taken out" }).getByRole("button", { name: "Format" }).click();
  await win2.getByRole("button", { name: "Remove Handle" }).click();
  await win2.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("group", { name: "Content Planner" }).locator(".ptype-row", { has: page.getByLabel("Name of Influencer") }).locator(".ptype-cols")).toHaveText(
    "18 columns",
  );
  const { data: after } = await admin.from("projects").select("column_labels, default_hidden_columns").eq("id", projectId).single();
  expect(after).toEqual({ column_labels: made!.column_labels, default_hidden_columns: made!.default_hidden_columns });
});

test("only Owners and Admins change project types; the team and clients read them", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const signIn = async (email: string, password: string) => {
    const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    await c.auth.signInWithPassword({ email, password });
    return c;
  };
  const { data: types } = await admin.from("project_types").select("id, name").eq("agency_id", frank.agencyId).eq("name", "Web");
  const web = types![0].id;

  // A client reads them (a post window places its type's fields), and can't change them.
  const client = await signIn(frank.clientEmail, frank.clientPassword);
  expect(((await client.from("project_types").select("id")).data ?? []).length).toBe(9);
  expect((await client.from("project_types").update({ name: "Hacked" }).eq("id", web).select("id")).data ?? []).toHaveLength(0);
  expect((await client.from("project_types").delete().eq("id", web).select("id")).data ?? []).toHaveLength(0);
  expect((await client.from("project_types").insert({ agency_id: frank.agencyId, delivery: "continuous", name: "Sneaky" })).error).not.toBeNull();

  // A User on the team: reads them, changes nothing, and the page says so.
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("memberships").update({ role: "user" }).eq("agency_id", frank.agencyId).eq("user_id", staffId);
  try {
    const user = await signIn(frank.staffEmail, frank.staffPassword);
    expect(((await user.from("project_types").select("id")).data ?? []).length).toBe(9);
    expect((await user.from("project_types").update({ name: "Hacked" }).eq("id", web).select("id")).data ?? []).toHaveLength(0);
    await frank.loginAsStaff(page);
    await page.goto(`${APP_URL}/settings/general/project-types`);
    await expect(page.getByText("Only Owners and Admins can change these.")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("group", { name: "Project", exact: true }).locator(".ps-label")).toHaveText(["Amazon", "Web", "Email", "Print and Events", "Other"]);
    await expect(page.getByRole("button", { name: "Add Type" })).toHaveCount(0);
  } finally {
    await admin.from("memberships").update({ role: "admin" }).eq("agency_id", frank.agencyId).eq("user_id", staffId);
  }
  expect((await admin.from("project_types").select("name").eq("id", web).single()).data!.name).toBe("Web");
});
