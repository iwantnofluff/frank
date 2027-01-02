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
const IN_TABLE: Record<string, string | string[]> = {
  // Brief
  Details: "",
  Concept: "Concept",
  Design: "",
  "Post Name": "Post Name",
  Format: "Format",
  Size: "Format",
  Slides: "Slides",
  Stories: "Slides",
  "Planned Date": "Planned Date",
  // Its live date (phase208), on every Content Planner post.
  "Live Date": "Live Date",
  Time: "Time",
  Team: "Team",
  Language: "Language",
  Collection: "Collection",
  "Notes for Designer": "Notes for Designer",
  "Notes for Designer, by slide": "Notes for Designer",
  "Notes for Designer, by story": "Notes for Designer",
  "References, Assets, Links": "Notes for Designer",
  // Production
  "Thumbnail Text on Image": "Thumbnail Text",
  VO: "VO",
  Script: "VO",
  "Text on Image": "Text on Image",
  // Content
  Creative: "Creative",
  // Their own columns (direct instruction, 26 Dec 2026).
  "Final Asset": "Final Asset",
  Thumbnail: "Creative",
  "Final Thumbnail": "Final Thumbnail",
  // The box in each of those two.
  Link: "",
  Copy: "Caption/Copy",
  Caption: "Caption/Copy",
  "Primary Text": "Caption/Copy",
  // A Meta ad's variants (decided directly, 11 Dec 2026), and their one
  // greyed place on any other post.
  "Caption A": ["Caption A", "Caption/Copy"],
  "Caption B": "Caption B",
  "Caption C": "Caption C",
  "Headline A": ["Headline A", "Caption/Copy"],
  "Headline B": "Headline B",
  "Headline C": "Headline C",
  "Headline D": "Headline D",
  "Headline E": "Headline E",
  "Caption A–C, Headline A–E": ["Caption A", "Caption B", "Caption C", "Headline A", "Headline B", "Headline C", "Headline D", "Headline E"],
  // How many of each, in the Brief (phase224): the table's Caption and
  // Headline columns, one past C or E for each more an ad has.
  // The section's own heading (one caption and headline group, phase226).
  "Captions and Headlines": ["Caption A", "Caption B", "Caption C", "Headline A", "Headline B", "Headline C", "Headline D", "Headline E"],
  Captions: ["Caption A", "Caption B", "Caption C"],
  Headlines: ["Headline A", "Headline B", "Headline C", "Headline D", "Headline E"],
  Headline: "Caption/Copy",
  Description: "Caption/Copy",
  "Call to Action": "Caption/Copy",
  "Alt Text": "Alt Text",
  // Checks (read for this only: the rest of Checks is Frank's checks)
  "WIIFM Direction": "WIIFM Direction",
};

// Table columns with no place in the window: its pill, and the comments.
const NOT_IN_WINDOW = new Set(["Status", "Internal Feedback", "Client Feedback"]);

// Every one of the planner's columns, shown.
const EVERY_COLUMN = [
  "liveDate", "time", "language", "collection", "creative", "type", "slides", "status", "postCopy",
  "captionA", "captionB", "captionC", "headlineA", "headlineB", "headlineC", "headlineD", "headlineE",
  "imageOnText", "thumbnailText", "artwork", "finalAsset", "finalThumbnail", "concept", "voiceover", "notes",
  "approach", "internalFeedback", "clientFeedback", "altText", "lead",
];

// Each kind of post: a Reel that's also a Carousel (every field in use), a
// Meta Feed Ad, an Instagram Post and a LinkedIn Text Post (fields their
// formats don't use are
// there, greyed: reported directly, 9 Dec 2026, Thumbnail Text missing on
// a Paid Campaign's post).
for (const formats of [["ig_reel", "ig_carousel"], ["meta_feed"], ["ig_feed"], ["li_text"], ["ig_story"]])
  test(`the post's window and the table match: ${formats.join(" + ")}`, async ({ page, frank }) => {
    test.setTimeout(90_000);
    await admin.from("creatives").update({ format: formats[0], formats }).eq("id", frank.creativeId);
    // Every column shown: the window keeps a greyed place for a field its
    // formats don't use only while the table shows it (19 Dec 2026).
    const { data: shown } = await admin
      .from("projects")
      .update({ default_column_order: EVERY_COLUMN, default_hidden_columns: [] })
      .eq("id", frank.projectId)
      .select("id");
    expect(shown).toHaveLength(1);
    await page.setViewportSize({ width: 1600, height: 1000 });
    await frank.loginAsStaff(page);
    await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
    await page.getByRole("button", { name: "Edit", exact: true }).click({ timeout: 20_000 });
    const win = page.getByRole("dialog");
    const seen = new Set<string>();
    for (const tab of ["Brief", "Production", "Content", "Checks"]) {
      await win.getByRole("tab", { name: tab }).click();
      await expect(win.locator(".mtabbody .msection-h").first()).toBeVisible();
      const names = await win.locator(".mtabbody").evaluate((b) =>
        [
          ...b.querySelectorAll(".msection-h"),
          ...[...b.querySelectorAll(".field > label, .field > span:first-child")].filter((e) => !e.closest("[data-cx]")),
        ].map((e) => (e.textContent ?? "").split("(")[0].trim()),
      );
      // Checks is read only for WIIFM Direction.
      for (const n of names) if (n && (tab !== "Checks" || n in IN_TABLE)) seen.add(n);
    }
    // Every field in the window is in the table…
    const missing = [...seen].filter((n) => !(n in IN_TABLE));
    expect(missing, "in the post's window with no table column named for it").toEqual([]);

    // …and every table column is in the window.
    await page.goto(`${APP_URL}/projects/${frank.projectId}`);
    await page.getByRole("button", { name: /^Columns/ }).click({ timeout: 20_000 });
    const pop = page.locator(".colpop");
    const columns = await pop.locator(".coled-row").evaluateAll((rows) =>
      rows.map((r) => ((r.querySelector("input[aria-label^='Name of']") as HTMLInputElement | null)?.value ?? r.querySelector(".coled-name")?.textContent ?? "").trim()),
    );
    const covered = new Set([...seen].flatMap((n) => IN_TABLE[n]).filter(Boolean));
    const notInWindow = columns.filter((c) => !NOT_IN_WINDOW.has(c) && !covered.has(c));
    expect(notInWindow, "a table column with no place in the post's window").toEqual([]);

    // And every one of Frank's columns says where it is in the window.
    const unplaced = await pop.locator(".coled-row").evaluateAll((rows) =>
      rows
        .filter((r) => r.querySelector(".coled-by")?.textContent === "Frank")
        .filter((r) => (r.querySelector(".coled-place")?.textContent ?? "—") === "—")
        .map((r) => (r.querySelector("input[aria-label^='Name of']") as HTMLInputElement | null)?.value),
    );
    expect(unplaced).toEqual([]);
  });
