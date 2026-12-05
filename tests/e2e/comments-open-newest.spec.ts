import { test, expect, APP_URL } from "./fixtures";

// A post's comments open at the newest, the oldest above (direct
// instruction, 5 Dec 2026), on the post's page and the review link.
test("a post's comments open scrolled to the newest, on the post and the review link", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  for (let n = 1; n <= 15; n++) await frank.insertCommentAsStaff(`Comment number ${n}, with enough words to take up a line or two of the panel.`, "public");

  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const list = page.locator(".review .cmts-b");
  await expect(list.getByText("Comment number 15,")).toBeInViewport({ timeout: 20_000 });
  await expect(list.getByText("Comment number 1,")).not.toBeInViewport();
  // Scrolled to its foot, the oldest still there above.
  expect(await list.evaluate((e) => e.scrollHeight - e.clientHeight - e.scrollTop)).toBeLessThan(2);

  await frank.createClientContact("Casey Client", "casey@example.com");
  const token = await frank.createSharedLink();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const guest = await ctx.newPage();
    await guest.goto(`${APP_URL}/review/${token}`);
    const glist = guest.locator(".dk-cmts");
    await expect(glist.getByText("Comment number 15,")).toBeInViewport({ timeout: 20_000 });
    await expect(glist.getByText("Comment number 1,")).not.toBeInViewport();
  } finally {
    await ctx.close();
  }
});
