import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// The post's window and the table always match (direct instruction, 9 Dec
// 2026: "there can never be a field in Edit post and not in Table"). Every
// field and section on the window's Brief, Production and Content tabs is
// named here with the table column that shows it; one added to the window
// without its column, or without being named here, fails this. Checks is
// Frank's checks of the work, not fields. A project's own fields are table
// columns by making (left out here). And every one of Frank's columns says
// where it is in the window.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// What the window shows, and the table column it's in.
const IN_TABLE: Record<string, string> = {
  // Brief
  Details: "",
  Concept: "Concept",
  Design: "",
  "Post Name": "Post Name",
  Format: "Format",
  Size: "Format",
  Slides: "Slides",
  "Publish Date": "Publish Date",
  Time: "Time",
  Team: "Team",
  Language: "Language",
  "Notes for Designer": "Notes for Designer",
  "Notes for Designer, by slide": "Notes for Designer",
  "References, Assets, Links": "Notes for Designer",
  // Production
  "Thumbnail Text on Image": "Thumbnail Text",
  VO: "VO",
  Script: "VO",
  "Text on Image": "Text on Image",
  // Content
  Creative: "Creative",
  "Final Asset": "Creative",
  Thumbnail: "Creative",
  "Final Thumbnail": "Creative",
  Link: "Creative",
  Copy: "Caption/Copy",
  Caption: "Caption/Copy",
  "Alt Text": "Alt Text",
};

test("every field in the post's window is in the table", async ({ page, frank }) => {
  test.setTimeout(90_000);
  // A Reel and a Carousel: every kind of field the window has.
  await admin.from("creatives").update({ format: "ig_reel", formats: ["ig_reel", "ig_carousel"] }).eq("id", frank.creativeId);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click({ timeout: 20_000 });
  const win = page.getByRole("dialog");
  const seen = new Set<string>();
  for (const tab of ["Brief", "Production", "Content"]) {
    await win.getByRole("tab", { name: tab }).click();
    await expect(win.locator(".mtabbody .msection-h").first()).toBeVisible();
    const names = await win.locator(".mtabbody").evaluate((b) =>
      [
        ...b.querySelectorAll(".msection-h"),
        ...[...b.querySelectorAll(".field > label, .field > span:first-child")].filter((e) => !e.closest("[data-cx]")),
      ].map((e) => (e.textContent ?? "").split("(")[0].trim()),
    );
    for (const n of names) if (n) seen.add(n);
  }
  const missing = [...seen].filter((n) => !(n in IN_TABLE));
  expect(missing, "in the post's window with no table column named for it").toEqual([]);

  // Each named column is a column of the table.
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.getByRole("button", { name: /^Columns/ }).click({ timeout: 20_000 });
  const pop = page.locator(".colpop");
  const columns = await pop.locator(".coled-row").evaluateAll((rows) =>
    rows.map((r) => ((r.querySelector("input[aria-label^='Name of']") as HTMLInputElement | null)?.value ?? r.querySelector(".coled-name")?.textContent ?? "").trim()),
  );
  // Week, Publish Date and Day stay put at the table's start.
  const all = new Set([...columns, "Publish Date"]);
  for (const column of new Set(Object.values(IN_TABLE).filter(Boolean))) expect(all.has(column), `${column} is a table column`).toBe(true);

  // And every one of Frank's columns says where it is in the window.
  const unplaced = await pop.locator(".coled-row").evaluateAll((rows) =>
    rows
      .filter((r) => r.querySelector(".coled-by")?.textContent === "Frank")
      .filter((r) => (r.querySelector(".coled-place")?.textContent ?? "—") === "—")
      .map((r) => (r.querySelector("input[aria-label^='Name of']") as HTMLInputElement | null)?.value),
  );
  expect(unplaced).toEqual([]);
});
