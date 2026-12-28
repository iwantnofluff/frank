import { createClient } from "@supabase/supabase-js";
import { test, expect } from "./fixtures";

// Every row white, whatever its stage; the one pointed at in one slight
// shade right across, its sticky columns too (direct instruction, 28 Dec
// 2026).
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

for (const kind of ["planner", "project"] as const)
  test(`a ${kind}'s rows are white, and the one pointed at is one shade across`, async ({ page, frank }) => {
    const projectId = kind === "planner" ? frank.projectId : await frank.createContinuousProject();
    const at = kind === "planner" ? { scheduled_at: new Date().toISOString() } : { due_on: new Date().toISOString().slice(0, 10) };
    const created_by = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
    const { error } = await admin.from("creatives").insert([
      { project_id: projectId, name: "All approved", format: "ig_feed", stage: 5, position: 11, created_by, ...at },
      { project_id: projectId, name: "Still in review", format: "ig_feed", stage: 3, position: 12, created_by, ...at },
    ]);
    if (error) throw error;
    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/projects/${projectId}`);
    for (const name of ["All approved", "Still in review"]) {
      const row = page.locator(".tbl tbody tr[data-row]", { hasText: name });
      const shades = () => row.locator("> td").evaluateAll((tds) => [...new Set(tds.map((t) => getComputedStyle(t).backgroundColor))]);
      await expect(row).toBeVisible({ timeout: 20_000 });
      await page.mouse.move(0, 0);
      await expect.poll(shades).toEqual(["rgb(255, 255, 255)"]);
      await row.locator("> td.skchk").hover();
      await expect.poll(shades).toEqual(["rgb(244, 248, 245)"]);
      if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/hover-${kind}-${name[0]}.png` });
    }
  });
