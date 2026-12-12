import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// A project's Board (decided directly, 12 Dec 2026): beside Table and
// Calendar, for the team. A column for each stage, Idea to Live, statuses
// as headings inside; the month the Table shows. A card dragged to another
// stage moves as its status pill would, out of Concept asking to approve
// it first; an Idea (no date) stays put.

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
  // The fixture's own post, undated: an Idea.
  await admin.from("creatives").update({ scheduled_at: null, stage: 1 }).eq("id", frank.creativeId);
  const stageOf = async (id: string) => (await admin.from("creatives").select("stage").eq("id", id).single()).data!.stage;

  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.getByRole("button", { name: "Board", exact: true }).click({ timeout: 20_000 });
  const board = page.locator(".board");
  const col = (n: number) => board.locator("section.board-col").nth(n);
  await expect(board.locator(".board-h b")).toHaveText(["0. Idea", "1. Concept", "2. In Production", "3. Internal Review", "4. Client Review", "5. Approved", "6. Live"]);
  // All seven fit at this width.
  const last = (await col(6).boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(1600);
  await expect(col(0)).toContainText("E2E Test Creative");
  await expect(col(1)).toContainText("Board Concept");
  await expect(col(2)).toContainText("Board Production");
  // Table-only controls go.
  await expect(page.getByRole("button", { name: /^Columns/ })).toHaveCount(0);

  // Dragged on a stage: moved.
  await board.locator(".board-card", { hasText: "Board Production" }).dragTo(col(3).locator(".board-h"));
  await expect.poll(() => stageOf(production)).toBe(3);
  await expect(col(3)).toContainText("Board Production");

  // Out of Concept: asks to approve it first.
  await board.locator(".board-card", { hasText: "Board Concept" }).dragTo(col(2).locator(".board-h"));
  const dialog = page.getByRole("dialog", { name: "Approve the Concept first?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Approve Concept" }).click();
  await expect.poll(() => stageOf(concept)).toBe(2);

  // An Idea doesn't move, and nothing lands in Idea.
  const idea = board.locator(".board-card", { hasText: "E2E Test Creative" });
  await expect(idea).toHaveAttribute("draggable", "false");
  await board.locator(".board-card", { hasText: "Board Production" }).dragTo(col(0));
  await page.waitForTimeout(800);
  expect(await stageOf(production)).toBe(3);

  // A click opens the post.
  await board.locator(".board-card", { hasText: "Board Production" }).click();
  await page.waitForURL(`**/creatives/${production}`);

  // Not a client's.
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const client = await ctx.newPage();
  await frank.loginAsClient(client);
  await client.goto(`${APP_URL}/projects/${frank.projectId}`);
  await expect(client.getByRole("button", { name: "Calendar", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(client.getByRole("button", { name: "Board", exact: true })).toHaveCount(0);
  await ctx.close();
});
