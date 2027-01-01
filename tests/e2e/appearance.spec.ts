import { test, expect, APP_URL } from "./fixtures";
import type { Page } from "@playwright/test";

// Light or dark (phase261): each person's own, in My Profile's Preferences.
// Light is exactly as it was; posts, print, sign-in and review links are
// light whatever's picked.
const CARD = "rgb(31, 39, 49)";
const WHITE = "rgb(255, 255, 255)";
const background = (p: Page, selector: string) => p.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor);
// A card's colour as the page has it, wherever it's used.
const surface = (p: Page, selector = "body") =>
  p.locator(selector).first().evaluate((el) => {
    const probe = el.appendChild(document.createElement("i"));
    probe.style.backgroundColor = "var(--surface)";
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  });

test("dark mode — yours alone, at once, and never on what stays light", async ({ page, browser, frank }) => {
  test.setTimeout(120_000);
  const html = page.locator("html");
  const pick = (name: string) => page.getByRole("radio", { name: new RegExp(`^${name}`) });
  await page.emulateMedia({ colorScheme: "light" });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/profile/preferences`);
  await expect(pick("Light")).toHaveAttribute("aria-checked", "true");
  await expect(html).not.toHaveAttribute("data-theme", /./);
  expect(await background(page, ".panel")).toBe(WHITE);

  try {
    await pick("Dark").click();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect.poll(() => background(page, ".panel")).toBe(CARD);
    await expect(page.getByRole("status")).toHaveText("Saved");

    // Said in the page itself, so it never opens white.
    const sent = await (await page.request.get(`${APP_URL}/projects/${frank.projectId}`)).text();
    expect(sent).toContain('dataset.theme="dark"');

    // A drawn post is as its platform shows it, and print is on white.
    await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
    await expect(page.locator(".phoneframe").first()).toBeVisible();
    await expect(html).toHaveAttribute("data-theme", "dark");
    expect(await surface(page)).toBe(CARD);
    expect(await surface(page, ".phoneframe")).toBe(WHITE);
    await page.emulateMedia({ media: "print" });
    expect(await surface(page)).toBe(WHITE);
    await page.emulateMedia({ media: "screen", colorScheme: "light" });

    // A review link is light, even for someone signed in with Dark on.
    const token = await frank.createSharedLink();
    await page.goto(`${APP_URL}/review/${token}`);
    await expect(page.getByText("E2E Test Creative").first()).toBeVisible();
    await expect(html).not.toHaveAttribute("data-theme", /./);

    // Someone else's Frank is as it was.
    const other = await browser.newPage();
    await other.goto(`${APP_URL}/login`);
    await expect(other.locator("html")).not.toHaveAttribute("data-theme", /./);
    await frank.loginAsClient(other);
    await other.goto(`${APP_URL}/profile/preferences`);
    await expect(other.getByRole("radio", { name: /^Light/ })).toHaveAttribute("aria-checked", "true");
    expect(await background(other, ".panel")).toBe(WHITE);
    await other.close();

    // As the device is set, and changing with it.
    await page.goto(`${APP_URL}/profile/preferences`);
    await pick("Match My Device").click();
    await expect(html).not.toHaveAttribute("data-theme", /./);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("status")).toHaveText("Saved");
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
  } finally {
    await page.goto(`${APP_URL}/profile/preferences`);
    await pick("Light").click();
    await expect(html).not.toHaveAttribute("data-theme", /./);
    await expect(page.getByRole("status")).toHaveText("Saved");
  }
});
