import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Speaking a comment (decided directly, 4 Dec 2026): the browser's own
// speech-to-text, stood in for here (it needs a speech service the test
// browser hasn't got), types into the comment box; for the team, Frank then
// tidies it (one AI request, its answer stood in for: a live answer is
// checked by hand, never here), with Undo; a client and a review link's
// visitor keep the words as heard, and spend no request.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const HEARD = "um so the logo is like too small make it bigger";
const TIDIED = "The logo is too small. Make it bigger.";

// A recogniser that "hears" HEARD, a word at a time, then waits for Stop.
async function fakeSpeech(page: import("@playwright/test").Page) {
  await page.addInitScript((heard) => {
    class FakeRecognition {
      lang = "";
      continuous = false;
      interimResults = false;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: heard.split(" ").slice(0, 3).join(" ") }], { isFinal: false })] }), 50);
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: heard }], { isFinal: true })] }), 150);
      }
      stop() {
        setTimeout(() => this.onend?.(), 20);
      }
      abort() {}
    }
    const w = window as unknown as { SpeechRecognition: unknown; webkitSpeechRecognition: unknown };
    w.SpeechRecognition = FakeRecognition;
    w.webkitSpeechRecognition = FakeRecognition;
  }, HEARD);
}

test("the team speaks a comment into the box, Frank tidies it, and Undo puts back what was heard", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await fakeSpeech(page);
  let asked: { creativeId?: string; text?: string } | null = null;
  await page.route("**/api/ai/tidy-comment", async (route) => {
    asked = JSON.parse(route.request().postData() ?? "{}");
    await route.fulfill({ json: { text: TIDIED } });
  });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const box = page.getByPlaceholder("Add a comment…");
  await expect(box).toBeVisible({ timeout: 20_000 });
  await box.fill("Two things.");

  // The mic is with Pin and Region above the box (direct instruction).
  await expect(page.locator(".cmt-tools").getByRole("button", { name: "Speak a comment" })).toBeVisible();
  await page.getByRole("button", { name: "Speak a comment" }).click();
  await expect(page.getByText("Listening. Tap the mic to stop.")).toBeVisible();
  // As it's heard, after what was there.
  await expect(box).toHaveValue(`Two things. ${HEARD}`);
  await page.getByRole("button", { name: "Stop speaking" }).click();
  await expect(box).toHaveValue(`Two things. ${TIDIED}`);
  expect(asked).toEqual({ creativeId: frank.creativeId, text: HEARD });
  await expect(page.getByText("Tidied by Frank.")).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(box).toHaveValue(`Two things. ${HEARD}`);
  await expect(page.getByText("Tidied by Frank.")).toHaveCount(0);

  // Posted as any comment is.
  await page.locator(".composer").getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.locator(".cmt", { hasText: HEARD })).toBeVisible();
});

test("a client and a review link's visitor speak a comment as heard, with no AI request", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  let tidyCalls = 0;
  const count = async (route: import("@playwright/test").Route) => {
    tidyCalls++;
    await route.abort();
  };

  await fakeSpeech(page);
  await page.route("**/api/ai/tidy-comment", count);
  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const box = page.getByPlaceholder("Add a comment…");
  await expect(box).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Speak a comment" }).click();
  await expect(box).toHaveValue(HEARD);
  await page.getByRole("button", { name: "Stop speaking" }).click();
  await expect(page.getByRole("button", { name: "Speak a comment" })).toBeVisible();
  await expect(box).toHaveValue(HEARD);

  await frank.createClientContact("Casey Client", "casey@example.com");
  const token = await frank.createSharedLink();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const guest = await ctx.newPage();
    await fakeSpeech(guest);
    await guest.route("**/api/ai/tidy-comment", count);
    await guest.goto(`${APP_URL}/review/${token}`);
    await guest.locator(".m-bar select").selectOption({ label: "Casey Client" });
    const gbox = guest.locator(".m-bar textarea");
    await guest.locator(".m-bar").getByRole("button", { name: "Speak a comment" }).click();
    await expect(gbox).toHaveValue(HEARD);
    await guest.locator(".m-bar").getByRole("button", { name: "Stop speaking" }).click();
    await expect(guest.locator(".m-bar").getByRole("button", { name: "Speak a comment" })).toBeVisible();
    await expect(gbox).toHaveValue(HEARD);
  } finally {
    await ctx.close();
  }
  expect(tidyCalls).toBe(0);
  expect((await admin.from("ai_usage_events").select("id", { count: "exact", head: true }).eq("agency_id", frank.agencyId)).count).toBe(0);
});

test("only the team can have a comment tidied", async ({ page, frank }) => {
  await frank.loginAsClient(page);
  const res = await page.request.post(`${APP_URL}/api/ai/tidy-comment`, { data: { creativeId: frank.creativeId, text: HEARD } });
  expect(res.status()).toBe(403);
});
