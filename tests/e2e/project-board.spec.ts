import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, openFilters } from "./fixtures";

// A project's Board (decided directly, 12 Dec 2026): beside Table and
// Calendar, for the team. A column for each stage, Idea to Live, statuses
// as headings inside; the month the Table shows. A card dragged to another
// stage moves as its status pill would, out of Concept asking to approve
// it first; an Idea (no date) stays put.

const NAMES = ["0. Idea", "1. Concept", "2. In Production", "3. Internal Review", "4. Client Review", "5. Approved", "6. Live", "7. Cancel"];
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("the Board: stages as columns, cards moved by dragging, the team's only", async ({ page, browser, frank }) => {
  test.setTimeout(150_000);
  const now = new Date().toISOString();
  const concept = await frank.createCreativeAtStage(1, "Board Concept");
  const production = await frank.createCreativeAtStage(2, "Board Production");
  await admin.from("creatives").update({ scheduled_at: now }).in("id", [concept, production]);
  await admin.from("creatives").update({ concept: "A clear concept" }).eq("id", concept);
  // A real image (a file the table can read), as its first version.
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const key = `${frank.agencyId}/${production}/${crypto.randomUUID()}-board-art.png`;
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  expect((await admin.storage.from("assets").upload(key, png, { contentType: "image/png" })).error).toBeNull();
  const { data: asset } = await admin
    .from("assets")
    .insert({ agency_id: frank.agencyId, storage_key: key, filename: "board-art.png", mime_type: "image/png", bytes: png.length, created_by: staffId })
    .select("id")
    .single();
  await admin.from("creative_versions").insert({ creative_id: production, version_no: 1, asset_id: asset!.id, created_by: staffId });
  // Artwork moves a post on to Internal Review; this one's back in Production.
  await admin.from("creatives").update({ stage: 2, status_id: null }).eq("id", production);
  // The fixture's own post, undated: an Idea.
  await admin.from("creatives").update({ scheduled_at: null, stage: 1 }).eq("id", frank.creativeId);
  // Two comments on it and a deleted one; none on the Concept.
  await admin.from("comments").insert([
    { creative_id: production, guest_name: "Priya", body: "One", visibility: "public" },
    { creative_id: production, guest_name: "Priya", body: "Two", visibility: "public", resolved_at: now },
    { creative_id: production, guest_name: "Priya", body: "Gone", visibility: "public", deleted_at: now },
  ]);
  const stageOf = async (id: string) => (await admin.from("creatives").select("stage").eq("id", id).single()).data!.stage;

  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.getByRole("button", { name: "Board", exact: true }).click({ timeout: 20_000 });
  const board = page.locator(".board");
  // A stage's column, by its name (Idea comes and goes before it).
  const col = (n: number) => board.locator(`section.board-col[aria-label^="${NAMES[n]}, "]`);
  // Idea left out to start with (direct instruction, 12 Dec 2026), the
  // view unchanged by it: no Save.
  await expect(board.locator(".board-h b")).toHaveText(["1. Concept", "2. In Production", "3. Internal Review", "4. Client Review", "5. Approved", "6. Live", "7. Cancel"]);
  await expect(page.getByRole("button", { name: "Cancel", exact: true })).toHaveCount(0);
  // Ticked back in from the Status menu.
  const tickIdea = async () => {
    await openFilters(page);
    await page.getByRole("button", { name: "Status", exact: true }).click();
    await page.getByRole("dialog", { name: "Statuses" }).getByRole("checkbox", { name: "0. Idea" }).click();
    await page.getByRole("dialog", { name: "Statuses" }).getByRole("button", { name: "Done" }).click();
    await page.keyboard.press("Escape");
  };
  await tickIdea();
  await expect(page.getByRole("button", { name: "Cancel", exact: true })).toHaveCount(0);
  await expect(board.locator(".board-h b")).toHaveText(["0. Idea", "1. Concept", "2. In Production", "3. Internal Review", "4. Client Review", "5. Approved", "6. Live", "7. Cancel"]);
  // Each column at least 240px, the board scrolling sideways rather than
  // squeezing them (direct instruction, 13 Dec 2026).
  for (const n of [0, 6]) expect((await col(n).boundingBox())!.width).toBeGreaterThanOrEqual(240);
  expect(await board.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  // Said so by the pointer, over a heading (direct instruction, 13 Dec 2026).
  const head = (await col(1).locator(".board-h").boundingBox())!;
  await page.mouse.move(head.x + 40, head.y + 15);
  await page.mouse.move(head.x + 60, head.y + 18);
  await expect(page.locator(".scrollhint-tip")).toHaveText(/Scroll\s*for more/);
  await page.mouse.move(5, 500);
  await expect(page.locator(".scrollhint-tip")).toHaveCount(0);
  await expect(col(0)).toContainText("E2E Test Creative");
  await expect(col(1)).toContainText("Board Concept");
  await expect(col(2)).toContainText("Board Production");
  // Its comments under its post type, as the post's page counts them
  // (direct instruction, 13 Dec 2026); nothing on a post with none.
  await expect(col(2).locator(".board-card", { hasText: "Board Production" }).locator(".cmtcount")).toHaveAttribute("aria-label", "2 comments");
  await expect(col(1).locator(".board-card", { hasText: "Board Concept" }).locator(".cmtcount")).toHaveCount(0);
  // Its statuses as pills, as elsewhere (direct instruction, 13 Dec 2026).
  await expect(col(2).locator(".board-sth .stg").first()).toBeVisible();
  // A card's post types as the Table's pills (direct instruction, 13 Dec 2026).
  await expect(col(2).locator(".board-card", { hasText: "Board Production" }).locator(".fmtchip")).not.toHaveCount(0);
  // Pointing at a card with artwork shows it in its phone, as the table's
  // Creative column does (direct instruction, 12 Dec 2026); one without,
  // the empty phone (reported directly, 13 Dec 2026: it showed nothing).
  // Once its artwork has loaded.
  const withArt = board.locator(".board-card", { hasText: "Board Production" });
  await expect(withArt.locator(".board-art img")).toBeVisible({ timeout: 20_000 });
  await expect(async () => {
    await page.mouse.move(5, 500);
    await withArt.hover();
    await expect(page.locator(".evpop.on")).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await page.mouse.move(5, 500);
  await expect(page.locator(".evpop.on")).toHaveCount(0);
  await expect(async () => {
    await page.mouse.move(5, 500);
    await board.locator(".board-card", { hasText: "Board Concept" }).hover();
    await expect(page.locator(".evpop.on")).toContainText("No artwork yet", { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await page.mouse.move(5, 500);
  // A post past its planned date and not live is late: its card's edge
  // and date in red (direct instruction, 13 Dec 2026); no team names.
  // Early today, so it's in the month shown whatever the day.
  const lateId = await frank.createCreativeAtStage(4, "Board Late");
  await admin.from("creatives").update({ scheduled_at: new Date(new Date().setHours(0, 1, 0, 0)).toISOString() }).eq("id", lateId);
  await page.reload();
  await page.getByRole("button", { name: "Board", exact: true }).click({ timeout: 20_000 });
  const lateCard = board.locator(".board-card", { hasText: "Board Late" });
  await expect(lateCard).toHaveClass(/\blate\b/, { timeout: 20_000 });
  await expect(lateCard).toHaveCSS("border-top-color", "rgb(255, 0, 0)");
  // The reload started the Board again without Idea: ticked back in.
  await tickIdea();
  await expect(board.locator(".board-h b")).toHaveCount(8);
  // No stage legend under the Board (direct instruction, 13 Dec 2026).
  await expect(page.locator(".callegend")).toBeHidden();
  // Table-only controls go.
  await expect(page.getByRole("button", { name: /^Columns/ })).toHaveCount(0);

  // Statuses filtered: only theirs have a column (direct instruction, 12
  // Dec 2026), and the changed view can be saved from the Board.
  await openFilters(page);
  await page.getByRole("button", { name: "Status", exact: true }).click();
  const statuses = page.getByRole("dialog", { name: "Statuses" });
  await statuses.getByRole("checkbox", { name: "All Statuses" }).click();
  for (const s of ["1. Concept", "2. In Production", "3. Internal Review"]) await statuses.getByRole("checkbox", { name: s }).click();
  await statuses.getByRole("button", { name: "Done" }).click();
  await page.keyboard.press("Escape");
  await expect(board.locator(".board-h b")).toHaveText(["1. Concept", "2. In Production", "3. Internal Review"]);
  await expect(page.getByRole("button", { name: "Save View" }).or(page.getByRole("button", { name: "Save", exact: true })).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  // The view's statuses back; Idea, unticked above, left out as the
  // Board starts.
  await expect(board.locator(".board-h b")).toHaveCount(7);

  // Pressed, before dragging: blue, so it's plain it moves (13 Dec 2026).
  const pressed = board.locator(".board-card", { hasText: "Board Production" });
  const pb = (await pressed.boundingBox())!;
  await page.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2);
  await page.mouse.down();
  await expect(pressed).toHaveCSS("border-top-color", "rgb(0, 123, 255)");
  await page.keyboard.press("Escape");
  await page.mouse.move(5, 900);
  await page.mouse.up();
  // Let go, its own edge again (red here: it's late).
  await expect(pressed).not.toHaveCSS("border-top-color", "rgb(0, 123, 255)");
  // Dragged on a stage: moved (dragged again should a busy page miss it).
  await expect(async () => {
    if ((await stageOf(production)) !== 3) await board.locator(".board-card", { hasText: "Board Production" }).dragTo(col(3).locator(".board-h"));
    expect(await stageOf(production)).toBe(3);
  }).toPass({ timeout: 20_000 });
  await expect(col(3)).toContainText("Board Production");

  // Out of Concept: asks to approve it first.
  await board.locator(".board-card", { hasText: "Board Concept" }).dragTo(col(2).locator(".board-h"));
  const dialog = page.getByRole("dialog", { name: "Approve the Concept first?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Approve Concept" }).click();
  await expect.poll(() => stageOf(concept)).toBe(2);

  // An Idea doesn't move, and nothing lands in Idea.
  await tickIdea();
  const idea = board.locator(".board-card", { hasText: "E2E Test Creative" });
  await expect(idea).toHaveAttribute("draggable", "false");
  await board.locator(".board-card", { hasText: "Board Production" }).dragTo(col(0));
  await page.waitForTimeout(800);
  expect(await stageOf(production)).toBe(3);

  // A click opens the post; back, it's the Board still (direct
  // instruction, 12 Dec 2026), and a new tab starts on Table.
  await board.locator(".board-card", { hasText: "Board Production" }).click();
  await page.waitForURL(`**/creatives/${production}`);
  // By the post's own way back: the Board, its card lit light blue, as a
  // table row is (direct instruction, 13 Dec 2026).
  await page.locator('a[href*="?post="]').first().click();
  await expect(page.getByRole("button", { name: "Board", exact: true })).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });
  await expect(page.locator(".board")).toBeVisible();
  await expect(board.locator(".board-card", { hasText: "Board Production" })).toHaveClass(/rowflash/, { timeout: 20_000 });
  const fresh = await page.context().newPage();
  await fresh.goto(`${APP_URL}/projects/${frank.projectId}`);
  await expect(fresh.getByRole("button", { name: "Table", exact: true })).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });
  await fresh.close();

  // The Calendar shows the same small picture beside a post with artwork
  // (direct instruction, 12 Dec 2026); one without has the grey icon, no
  // picture in it (13 Dec 2026).
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await expect(page.locator(".ev", { hasText: "Board Production" }).locator(".eart img")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".ev", { hasText: "Board Concept" }).locator(".eart")).toHaveCount(1);
  await expect(page.locator(".ev", { hasText: "Board Concept" }).locator(".eart img, .eart video")).toHaveCount(0);
  // On the Table, a post with no artwork: the small phone, empty, and its
  // preview on hover, the empty phone (13 Dec 2026).
  await page.getByRole("button", { name: "Table", exact: true }).click();
  const emptyCell = page.locator("tr", { hasText: "Board Concept" }).locator("td.artcell-td");
  await expect(emptyCell.locator(".artcell-empty .artmini")).toBeVisible({ timeout: 20_000 });
  await expect(async () => {
    await page.mouse.move(5, 800);
    await emptyCell.hover();
    await expect(page.locator(".evpop.on")).toContainText("No artwork yet", { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await page.mouse.move(5, 800);

  // Not a client's.
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const client = await ctx.newPage();
  await frank.loginAsClient(client);
  await client.goto(`${APP_URL}/projects/${frank.projectId}`);
  await expect(client.getByRole("button", { name: "Calendar", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(client.getByRole("button", { name: "Board", exact: true })).toHaveCount(0);
  await ctx.close();
});

// How wide the Board's columns are, for the whole workspace, from Settings
// → General → Preferences (phase220, decided directly 13 Dec 2026): Default
// a little wider than they were, Compact as they were, Comfortable wider
// again. Measured at a width where each column sits at its least.
test("the Board's column width is the workspace's choice", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  const colWidth = async () => {
    await page.goto(`${APP_URL}/projects/${frank.projectId}`);
    await page.getByRole("button", { name: "Board", exact: true }).click({ timeout: 20_000 });
    return Math.round((await page.locator(".board-col").first().boundingBox())!.width);
  };
  expect(await colWidth()).toBe(270);
  for (const [value, px] of [["comfortable", 310], ["compact", 240]] as const) {
    await page.goto(`${APP_URL}/settings/general/preferences`);
    await expect(page.getByLabel("Column width")).toBeEnabled({ timeout: 20_000 });
    await page.getByLabel("Column width").selectOption(value);
    await expect(page.locator(".panel", { hasText: "Column width" }).getByText("Saved")).toBeVisible();
    expect((await admin.from("agency_settings").select("board_width").eq("agency_id", frank.agencyId).single()).data!.board_width).toBe(value);
    expect(await colWidth()).toBe(px);
  }
});

// Direct instruction, 2 Jan 2027.
test("each Board column scrolls under its own heading, the page staying put", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const ids = await Promise.all(Array.from({ length: 14 }, (_, i) => frank.createCreativeAtStage(4, `Tall ${String(i + 1).padStart(2, "0")}`)));
  await frank.createCreativeAtStage(5, "Short one");
  await Promise.all(ids.map((id, i) => admin.from("creatives").update({ status_id: null, scheduled_at: `2027-03-${String(i + 1).padStart(2, "0")}T10:00:00Z` }).eq("id", id)));
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 760 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}?month=2027-03`);
  await page.getByRole("button", { name: "Board", exact: true }).click({ timeout: 20_000 });
  const col = (n: number) => page.locator(`section.board-col[aria-label^="${NAMES[n]}, "]`);
  const card = (name: string) => page.locator(".board-card", { hasText: name });
  await expect(card("Tall 14")).toBeAttached();
  const top = async (l: ReturnType<typeof page.locator>) => Math.round((await l.boundingBox())!.y);
  const places = async () => [await top(page.locator(".tray[aria-label=View]")), await top(col(4).locator(".board-h")), await top(card("Short one"))];
  const was = await places();
  // All of the column in the window; a short one only as tall as its cards.
  const tall = (await col(4).boundingBox())!;
  expect(tall.y + tall.height).toBeLessThanOrEqual(760);
  expect((await col(5).boundingBox())!.height).toBeLessThan(tall.height / 2);
  await expect(card("Tall 14")).not.toBeInViewport();
  await col(4).locator(".board-b").hover();
  await page.mouse.wheel(0, 4000);
  await expect(card("Tall 14")).toBeInViewport({ ratio: 1 });
  await expect(card("Tall 01")).not.toBeInViewport();
  expect(await places()).toEqual(was);
  // Dragged from there to the next column.
  await card("Tall 14").dragTo(col(5).locator(".board-h"));
  await expect(col(5)).toContainText("Tall 14");
});
