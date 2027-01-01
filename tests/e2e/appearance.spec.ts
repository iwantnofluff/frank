import { test, expect, APP_URL, PHONE_VIEWPORT } from "./fixtures";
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

test("the sun and moon in your picture's menu, on a phone too", async ({ page, frank }) => {
  test.setTimeout(60_000);
  const html = page.locator("html");
  const open = () => page.getByRole("button", { name: "Your account" }).click();
  const option = (name: string) => page.getByRole("menuitemradio", { name });
  await page.emulateMedia({ colorScheme: "light" });
  await frank.loginAsClient(page);
  try {
    for (const size of [{ width: 1280, height: 800 }, PHONE_VIEWPORT]) {
      await page.setViewportSize(size);
      await page.goto(`${APP_URL}/dashboard`);
      await open();
      await expect(option("Light")).toHaveAttribute("aria-checked", "true");
      let saved = page.waitForResponse((r) => r.request().method() === "PATCH" && r.url().includes("/users"));
      await option("Dark").click();
      await expect(html).toHaveAttribute("data-theme", "dark");
      await expect(option("Dark")).toHaveAttribute("aria-checked", "true");
      await saved;
      // Kept, and back again from the same menu, still open.
      await page.reload();
      await expect(html).toHaveAttribute("data-theme", "dark");
      await open();
      saved = page.waitForResponse((r) => r.request().method() === "PATCH" && r.url().includes("/users"));
      await option("Light").click();
      await expect(html).not.toHaveAttribute("data-theme", /./);
      await saved;
    }
    // Size isn't on a phone; on a computer it's at once, the menu still
    // under the picture.
    await expect(page.getByRole("group", { name: "Size" })).toHaveCount(0);
    await page.setViewportSize({ width: 1280, height: 800 });
    await option("Comfortable").click();
    await expect(html).toHaveAttribute("data-size", "comfortable");
    await expect(option("Comfortable")).toHaveAttribute("aria-checked", "true");
    await expect
      .poll(async () => {
        const [menu, me] = [await page.getByRole("menu", { name: "Your account" }).boundingBox(), await page.getByRole("button", { name: "Your account" }).boundingBox()];
        return Math.round(menu!.y - me!.y - me!.height);
      })
      .toBe(6);
    // A smaller menu is drawn up under the pointer: never onto Sign out.
    const box = (await option("Compact").boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.click(x, y);
    await expect(html).not.toHaveAttribute("data-size", /./);
    await page.waitForTimeout(300);
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest(".cpr")?.textContent, [x, y])).not.toMatch(/Sign out/);
  } finally {
    await page.goto(`${APP_URL}/dashboard`);
    await open();
    if ((await option("Light").getAttribute("aria-checked")) !== "true") await option("Light").click();
    if ((await option("Compact").getAttribute("aria-checked")) !== "true") await option("Compact").click();
    await expect(html).not.toHaveAttribute("data-theme", /./);
  }
});
