import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Clients in an order, the same three as a client's projects (direct
// instruction, 7 Dec 2026): Latest activity (the Last Activity column),
// A–Z and Recently added. The choice remembered.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("Clients sorts by Latest activity, A–Z and Recently added", async ({ page, frank }) => {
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
  const sortBy = page.getByLabel("Sort clients");

  await page.goto(`${APP_URL}/dashboard`);
  await expect(sortBy).toHaveValue("latest", { timeout: 20_000 });
  expect(await sortBy.locator("option").allTextContents()).toEqual(["Latest activity", "A–Z", "Recently added"]);
  await expect.poll(names).toEqual(["E2E Test Client", "Zed Co", "Alpha Co"]);

  await sortBy.selectOption("name");
  await expect.poll(names).toEqual(["Alpha Co", "E2E Test Client", "Zed Co"]);
  await sortBy.selectOption("added");
  await expect.poll(names).toEqual(["Zed Co", "E2E Test Client", "Alpha Co"]);
  // Remembered.
  await page.reload();
  await expect(sortBy).toHaveValue("added", { timeout: 20_000 });
});
