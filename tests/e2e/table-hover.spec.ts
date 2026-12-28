import { createClient } from "@supabase/supabase-js";
import { test, expect } from "./fixtures";

// A row's colour is one right across, its sticky columns too, at rest and
// pointed at: green for Approved and Live, red for cancelled, else white
// (direct instruction, 28 Dec 2026).
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

for (const kind of ["planner", "project"] as const)
  test(`a ${kind}'s rows are green when approved, red when cancelled, else white, one shade across`, async ({ page, frank }) => {
    const projectId = kind === "planner" ? frank.projectId : await frank.createContinuousProject();
    const at = kind === "planner" ? { scheduled_at: new Date().toISOString() } : { due_on: new Date().toISOString().slice(0, 10) };
    const created_by = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
    const { error } = await admin.from("creatives").insert([
      { project_id: projectId, name: "All approved", format: "ig_feed", stage: 5, position: 11, created_by, ...at },
      { project_id: projectId, name: "Still in review", format: "ig_feed", stage: 3, position: 12, created_by, ...at },
      { project_id: projectId, name: "Stopped", format: "ig_feed", stage: 7, position: 14, created_by, ...at },
    ]);
    if (error) throw error;
    // Cancelled (phase255), and one on a status named so in Live: red, not green.
    const { data: status, error: statusError } = await admin
      .from("stage_statuses")
      .insert({ agency_id: frank.agencyId, stage: 6, label: "Cancelled by client", position: 90 })
      .select("id")
      .single();
    if (statusError) throw statusError;
    const { error: offError } = await admin
      .from("creatives")
      .insert({ project_id: projectId, name: "Called off", format: "ig_feed", stage: 6, status_id: status.id, position: 13, created_by, ...at });
    if (offError) throw offError;
    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/projects/${projectId}`);
    for (const [name, rest, pointed] of [
      ["All approved", "rgb(251, 254, 252)", "rgb(247, 253, 249)"],
      ["Still in review", "rgb(255, 255, 255)", "rgb(247, 249, 251)"],
      ["Stopped", "rgb(255, 251, 251)", "rgb(255, 247, 247)"],
      ["Called off", "rgb(255, 251, 251)", "rgb(255, 247, 247)"],
    ]) {
      const row = page.locator(".tbl tbody tr[data-row]", { hasText: name });
      const shades = () => row.locator("> td").evaluateAll((tds) => [...new Set(tds.map((t) => getComputedStyle(t).backgroundColor))]);
      await expect(row).toBeVisible({ timeout: 20_000 });
      await page.mouse.move(0, 0);
      await expect.poll(shades).toEqual([rest]);
      await row.locator("> td.skchk").hover();
      await expect.poll(shades).toEqual([pointed]);
      if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/hover-${kind}-${name[0]}.png` });
    }
  });
