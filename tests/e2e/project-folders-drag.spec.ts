import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// A client's projects dragged into its folders (direct instruction, 7 Dec
// 2026), and out again onto "No folder". The team only.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("a project is dragged into a folder and back out", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: folder } = await admin
    .from("project_folders")
    .insert({ client_id: frank.clientId, name: "Spring", created_by: staffId })
    .select("id")
    .single();
  const folderOf = async () =>
    (await admin.from("projects").select("folder_id").eq("id", frank.projectId).single()).data!.folder_id as string | null;

  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  const row = page.locator(".crow", { hasText: "E2E Test Project" });
  const spring = page.locator(".crow.folder-band", { hasText: "Spring" });
  await expect(spring).toContainText("0 projects", { timeout: 20_000 });
  await expect(row).toHaveAttribute("draggable", "true");

  // In: the folder counts it, and it's saved.
  await row.dragTo(spring);
  await expect(spring).toContainText("1 project");
  await expect.poll(folderOf).toBe(folder!.id);
  // Its own folder isn't a place to drop it; "No folder" appears only while dragging.
  await expect(page.locator(".nofolder")).toHaveCount(0);

  // Out again.
  await row.hover();
  await page.mouse.down();
  await page.mouse.move(700, 600, { steps: 5 });
  const out = page.locator(".nofolder");
  await expect(out).toHaveText("Drop here to take E2E Test Project out of its folder");
  await out.hover();
  await page.mouse.up();
  await expect(spring).toContainText("0 projects");
  await expect.poll(folderOf).toBeNull();
  await page.reload();
  await expect(spring).toContainText("0 projects", { timeout: 20_000 });

  // A client's own people can't drag.
  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  await expect(page.locator(".crow", { hasText: "E2E Test Project" })).toHaveAttribute("draggable", "false", { timeout: 20_000 });
});
