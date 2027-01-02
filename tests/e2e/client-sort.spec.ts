import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Clients in an order, the same as a client's projects (direct instruction,
// 7 Dec 2026): by Last Activity (its column), Name or Date Added, either way
// round. The choice remembered.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("Clients sorts by Last Activity, Name and Date Added, either way round", async ({ page, frank }) => {
  test.setTimeout(90_000);
  // Alpha added longest ago, Zed five days ago, the fixture's ten days ago
  // but with a post today, so the latest activity.
  const day = 86_400_000;
  const ago = (n: number) => new Date(Date.now() - n * day).toISOString();
  await admin.from("clients").update({ created_at: ago(10) }).eq("id", frank.clientId);
  await admin.from("clients").insert({ agency_id: frank.agencyId, name: "Alpha Co", created_at: ago(30) });
  await admin.from("clients").insert({ agency_id: frank.agencyId, name: "Zed Co", created_at: ago(5) });

  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  const names = () => page.locator(".crow:not(.head) .cname .t b").allTextContents();
  const sort = page.getByRole("button", { name: /^Sort/ });
  const row = (name: string) => page.getByRole("button", { name, exact: true });

  await page.goto(`${APP_URL}/dashboard`);
  await expect.poll(names, { timeout: 20_000 }).toEqual(["E2E Test Client", "Zed Co", "Alpha Co"]);
  // The tables' own Sort, in the box with Active and Archived (direct
  // instruction, 2 Jan 2027).
  await expect(page.getByRole("group", { name: "Show" }).getByRole("button")).toHaveCount(3);
  await sort.click();
  expect(await page.locator(".sortpop-opt").allTextContents()).toEqual(["Last Activity", "Name", "Date Added"]);
  await expect(row("Last Activity, Newest first")).toHaveAttribute("aria-pressed", "true");

  await row("Name").click();
  await expect.poll(names).toEqual(["Alpha Co", "E2E Test Client", "Zed Co"]);
  await row("Name, Z to A").click();
  await expect.poll(names).toEqual(["Zed Co", "E2E Test Client", "Alpha Co"]);
  await row("Date Added").click();
  await expect.poll(names).toEqual(["Zed Co", "E2E Test Client", "Alpha Co"]);
  await row("Date Added, Oldest first").click();
  await expect.poll(names).toEqual(["Alpha Co", "E2E Test Client", "Zed Co"]);
  // Remembered, and the button says it isn't the usual order.
  await page.reload();
  await expect.poll(names, { timeout: 20_000 }).toEqual(["Alpha Co", "E2E Test Client", "Zed Co"]);
  await expect(page.getByRole("button", { name: "Sort, some on" })).toBeVisible();
});

test("an order picked before Sort's two ways round is kept", async ({ page, frank }) => {
  await admin.from("clients").insert({ agency_id: frank.agencyId, name: "Alpha Co", created_at: new Date(Date.now() - 864e6).toISOString() });
  await page.addInitScript(() => localStorage.setItem("frank-client-sort", JSON.stringify({ state: { sort: "name" }, version: 1 })));
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/dashboard`);
  await expect.poll(() => page.locator(".crow:not(.head) .cname .t b").allTextContents(), { timeout: 20_000 }).toEqual(["Alpha Co", "E2E Test Client"]);
});
