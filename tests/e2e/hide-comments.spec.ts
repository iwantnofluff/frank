import { test, expect, APP_URL } from "./fixtures";

// Hiding the comments (decided directly, 5 Dec 2026): on a computer, the
// header's button folds them into a slim tab with the open count, which
// brings them back, as does C (but not while typing); remembered in this
// browser. The same on the review link.
test("the comments fold into a tab with the open count, stay hidden, and come back by the tab or C", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  await frank.insertCommentAsStaff("First comment.", "public");
  await frank.insertCommentAsStaff("Second comment.", "public");
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(page.getByText("Second comment.")).toBeVisible({ timeout: 20_000 });

  // Half a comment written, then hidden: the post takes the room.
  await page.getByPlaceholder("Add a comment…").fill("Half written");
  const before = (await page.locator(".review .stage").boundingBox())?.width ?? 0;
  await page.getByRole("button", { name: "Hide comments" }).click();
  const tab = page.getByRole("button", { name: "Show comments, 2 open" });
  await expect(tab).toContainText("2");
  await expect(page.getByText("Second comment.")).toBeHidden();
  await expect.poll(async () => (await page.locator(".review .stage").boundingBox())?.width ?? 0).toBeGreaterThan(before + 200);

  // Remembered on reload; C brings them back, with what was written.
  await page.reload();
  await expect(page.getByRole("button", { name: "Show comments, 2 open" })).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press("c");
  await expect(page.getByText("Second comment.")).toBeVisible();
  // Typing a c in the box doesn't hide them.
  await page.getByPlaceholder("Add a comment…").fill("");
  await page.getByPlaceholder("Add a comment…").pressSequentially("cc");
  await expect(page.getByText("Second comment.")).toBeVisible();
  await page.getByPlaceholder("Add a comment…").fill("Half written");
  await page.getByRole("button", { name: "Hide comments" }).click();
  // Fullscreen opens with them hidden whatever the page's choice (direct
  // instruction, 5 Dec 2026); shown there, the page keeps its own.
  await page.getByRole("button", { name: "See the phone full size" }).click();
  await expect(page.getByRole("dialog", { name: "The post full size" })).toBeVisible();
  await expect(page.locator("aside.cmts")).toBeHidden();
  await page.getByRole("button", { name: "Show comments, 2 open" }).click();
  await expect(page.locator("aside.cmts")).toBeVisible();
  // Closed, the page still has them hidden, as it was left.
  await page.getByRole("button", { name: "Close the full-size view" }).click();
  await expect(page.locator("aside.cmts")).toBeHidden();
  await page.getByRole("button", { name: "Show comments, 2 open" }).click();
  await expect(page.getByPlaceholder("Add a comment…")).toHaveValue("Half written");
  // Shown on the page, Fullscreen still opens with them hidden.
  await page.getByRole("button", { name: "See the phone full size" }).click();
  await expect(page.locator("aside.cmts")).toBeHidden();
  // C shows them there too.
  await page.keyboard.press("c");
  await expect(page.locator("aside.cmts")).toBeVisible();
  await page.getByRole("button", { name: "Close the full-size view" }).click();
  await expect(page.locator("aside.cmts")).toBeVisible();

  // The review link, as a visitor.
  await frank.createClientContact("Casey Client", "casey@example.com");
  const token = await frank.createSharedLink();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const guest = await ctx.newPage();
    await guest.goto(`${APP_URL}/review/${token}`);
    await expect(guest.getByText("Second comment.")).toBeVisible({ timeout: 20_000 });
    await guest.getByRole("button", { name: "Hide comments" }).click();
    await expect(guest.getByText("Second comment.")).toBeHidden();
    await guest.getByRole("button", { name: "Show comments, 2 open" }).click();
    await expect(guest.getByText("Second comment.")).toBeVisible();
  } finally {
    await ctx.close();
  }
});
