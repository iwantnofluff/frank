import { test, expect, APP_URL } from "./fixtures";

// How large Frank is (phase260): each person's own, in My Profile's
// Preferences. Compact is exactly as written; the others are that much
// larger, from a tablet up.
test("display size — yours alone, at once, and from the first paint", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  const textPx = (p = page) => p.locator("body").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const railPx = () => page.locator(".topbar").evaluate((el) => el.getBoundingClientRect().height);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/profile/preferences`);
  const pick = (name: string) => page.getByRole("radio", { name: new RegExp(`^${name}`) });
  await expect(pick("Compact")).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("html")).not.toHaveAttribute("data-size", /./);
  expect(await textPx()).toBe(15.2);
  const bar = await railPx();

  try {
    await pick("Standard").click();
    await expect(page.locator("html")).toHaveAttribute("data-size", "standard");
    expect(await textPx()).toBeCloseTo(15.2 * 1.07, 1);
    await pick("Comfortable").click();
    await expect(page.locator("html")).toHaveAttribute("data-size", "comfortable");
    expect(await textPx()).toBeCloseTo(15.2 * 1.14, 1);
    expect((await railPx()) / bar).toBeCloseTo(1.14, 1);
    await expect(page.getByRole("status")).toHaveText("Saved");

    // Said in the page itself, so it never opens at the wrong size.
    const html = await (await page.request.get(`${APP_URL}/projects/${frank.projectId}`)).text();
    expect(html).toContain('dataset.size="comfortable"');

    // The table's columns are wider too, a drawn post isn't.
    await page.goto(`${APP_URL}/projects/${frank.projectId}?month=2027-03`);
    const name = page.locator("th", { hasText: "Post Name" });
    await expect(name).toBeVisible();
    expect(await name.evaluate((el) => el.getBoundingClientRect().width)).toBeCloseTo(196 * 1.14, 0);
    await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
    await expect(page.locator(".phoneframe").first()).toBeVisible();
    expect(await page.locator(".phoneframe").first().evaluate((el) => getComputedStyle(el).getPropertyValue("--ts").trim())).toBe("1");

    // A narrow window steps down a size, and a phone keeps its own.
    await page.setViewportSize({ width: 1024, height: 768 });
    expect(await textPx()).toBeCloseTo(15.2 * 1.07, 1);
    await page.setViewportSize({ width: 960, height: 768 });
    expect(await textPx()).toBe(15.2);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await textPx()).toBe(15.2);
    await page.setViewportSize({ width: 1280, height: 800 });

    // Someone else's Frank is as it was.
    const other = await browser.newPage();
    await frank.loginAsClient(other);
    await other.goto(`${APP_URL}/profile/preferences`);
    await expect(other.getByRole("radio", { name: /^Compact/ })).toHaveAttribute("aria-checked", "true");
    expect(await textPx(other)).toBe(15.2);
    await other.close();
  } finally {
    await page.goto(`${APP_URL}/profile/preferences`);
    await pick("Compact").click();
    await expect(page.locator("html")).not.toHaveAttribute("data-size", /./);
    await expect(page.getByRole("status")).toHaveText("Saved");
  }
});
