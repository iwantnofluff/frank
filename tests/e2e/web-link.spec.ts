import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// A Web project's Link (phase249, direct instruction 26 Dec 2026): any
// number of links after Creative, "Live or Staging" under its name, filled in the post's
// window and opened from the table, as references are.
test("a Web project has Links, live or staging, that open from the table", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  await page.waitForSelector(".clients, .empty");
  await page.click('button:has-text("New Project")');
  const name = `E2E Web ${Date.now()}`;
  await page.fill("#newName", name);
  await page.locator("#newType").selectOption({ label: "Web" });
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: /^Create/ }).click();
  await expect.poll(async () => (await admin.from("projects").select("default_column_order").eq("name", name).maybeSingle()).data?.default_column_order?.length ?? 0).toBeGreaterThan(0);
  const { data: project } = await admin.from("projects").select("id").eq("name", name).single();
  const { data: col } = await admin.from("custom_columns").select("id, key").eq("project_id", project!.id).eq("label", "Link").single();
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: post, error } = await admin
    .from("creatives")
    .insert({ project_id: project!.id, name: "Home Page", format: "lp", formats: ["lp"], due_on: new Date().toISOString().slice(0, 10), created_by: staffId })
    .select("id")
    .single();
  expect(error).toBeNull();

  await page.goto(`${APP_URL}/projects/${project!.id}`);
  const head = page.locator(".tbl th", { hasText: "Live or Staging" });
  await expect(head).toContainText("Link");
  const row = page.locator(".tbl tbody tr", { hasText: "Home Page" });
  await row.getByRole("button", { name: "Add Link" }).click();

  const field = page.locator(`.modal [data-cx="${col!.key}"]`);
  await expect(field.locator("label")).toHaveText("Link (Live or Staging)");
  // Two, as references are: a box each, with Open and remove.
  const box = (n: number) => field.getByRole("textbox", { name: `Link ${n}`, exact: true });
  await box(1).fill("staging.example.com/home");
  await field.getByRole("button", { name: "+ Add Link" }).click();
  await box(2).fill("https://example.com/home");
  await field.getByRole("button", { name: "+ Add Link" }).click();
  await box(3).fill("https://example.com/old");
  await expect(field.getByRole("link", { name: "Open Link 1" })).toHaveAttribute("href", "https://staging.example.com/home");
  await field.getByRole("button", { name: "Remove Link 3" }).click();
  await expect(box(3)).toHaveCount(0);
  await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
  await expect
    .poll(async () => (await admin.from("creatives").select("cx").eq("id", post!.id).single()).data!.cx?.[col!.key])
    .toEqual(["staging.example.com/home", "https://example.com/home"]);

  await page.goto(`${APP_URL}/projects/${project!.id}`);
  const link = row.getByRole("link", { name: "staging.example.com/home" });
  await expect(link).toHaveAttribute("href", "https://staging.example.com/home");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(row.getByRole("link", { name: "https://example.com/home" })).toBeVisible();
  // After Creative, and Final Asset has its column, after Team.
  const heads = await page.locator(".tbl thead tr").first().locator("th").evaluateAll((ths) => ths.map((t) => (t.textContent ?? "").trim()));
  const at = (name: string) => heads.findIndex((h) => h.startsWith(name));
  expect(at("Link")).toBe(at("Creative") + 1);
  expect(at("Final Asset")).toBe(at("Team") + 1);
  // Hidden to begin with (phase250), there to tick; and none offered that
  // the window has no field for (26 Dec 2026).
  for (const name of ["Concept", "Notes for Designer"]) expect(at(name)).toBe(-1);
  await page.getByRole("button", { name: /^Columns/ }).click();
  const offered = await page
    .locator(".colpop .coled-row")
    .evaluateAll((rows) => rows.map((r) => ((r.querySelector("input[aria-label^='Name of']") as HTMLInputElement | null)?.value ?? r.querySelector(".coled-name")?.textContent ?? "").trim()));
  for (const name of ["Concept", "Notes for Designer", "Copy", "WIIFM Direction", "Principles"]) expect(offered).toContain(name);
  for (const name of ["Alt Text", "Text on Image", "Thumbnail Text", "VO", "Slides", "Final Thumbnail"]) expect(offered).not.toContain(name);
  await page.keyboard.press("Escape");
  await row.getByRole("button", { name: "Update Asset Name" }).click();
  await page.locator(".modal .mtabs").getByRole("tab", { name: "Content" }).click();
  await page.locator(".modal").getByText("Final Asset", { exact: true }).waitFor();
  for (const fold of await page.locator(".modal .msection-fold[aria-expanded=false]").all()) await fold.click();
  await expect(page.locator(".modal").getByText("Alt Text", { exact: true })).toHaveCount(0);

  // The client sees it, its words and the link, with nothing to edit.
  const other = await page.context().browser()!.newContext();
  const client = await other.newPage();
  await frank.loginAsClient(client);
  await client.goto(`${APP_URL}/projects/${project!.id}`);
  await expect(client.locator(".tbl th", { hasText: "Live or Staging" })).toContainText("Link");
  const theirs = client.locator(".tbl tbody tr", { hasText: "Home Page" });
  await expect(theirs.getByRole("link", { name: "staging.example.com/home" })).toBeVisible();
  await expect(theirs.getByRole("button", { name: "Update Link" })).toHaveCount(0);
  await other.close();
});
