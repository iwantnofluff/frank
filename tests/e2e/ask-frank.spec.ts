import { test, expect, APP_URL } from "./fixtures";

// Ask Frank (phase147, direct instruction): Help renamed, with "Ask Frank
// anything" at its foot. The answer is stubbed here (a live AI answer is
// never asserted on); the route is checked for who may ask.
const ANSWER = [
  "Move the post to Client Review, then share a link.",
  "",
  "1. Open the post and choose Share.",
  "2. Copy the link and send it.",
  "",
  "See [Send Posts to Your Client for Review](help:send-for-review), or your [team](/settings/team/users). [Show me](showme:send-for-review)",
].join("\n");

test("Ask Frank answers in the panel, with links to a topic, a page and Show Me", async ({ page, frank }) => {
  test.setTimeout(120_000);
  let asked: { question?: string; path?: string } = {};
  await page.route("**/api/ai/ask-frank", async (route) => {
    asked = route.request().postDataJSON();
    const lines = [
      { type: "text", text: ANSWER.slice(0, 40) },
      { type: "text", text: ANSWER.slice(40) },
      { type: "done", text: ANSWER },
    ];
    await route.fulfill({ status: 200, contentType: "application/x-ndjson", body: lines.map((l) => JSON.stringify(l)).join("\n") + "\n" });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.getByRole("button", { name: "Ask Frank", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Ask Frank" });
  await expect(panel.locator(".help-h")).toContainText("Ask Frank");
  const box = panel.getByLabel("Ask Frank anything");
  await box.fill("How do I send a post for approval?");
  await expect(panel.getByRole("button", { name: "Ask", exact: true })).toBeEnabled({ timeout: 20_000 });
  await box.press("Enter");
  await expect(panel.locator(".ask-q")).toHaveText("How do I send a post for approval?");
  expect(asked.question).toBe("How do I send a post for approval?");
  expect(asked.path).toBe("/dashboard");
  const answer = panel.locator(".ask-a");
  await expect(answer.locator("ol li")).toHaveCount(2);
  await expect(box).toHaveValue("");

  // A topic opens in the panel; Back returns to the conversation.
  await answer.getByRole("button", { name: "Send Posts to Your Client for Review" }).click();
  await expect(panel.locator(".help-title")).toHaveText("Send Posts to Your Client for Review");
  await panel.getByRole("button", { name: "Back" }).click();
  await expect(panel.locator(".ask-q")).toBeVisible();
  // A page link goes there, the panel staying open on the conversation.
  await answer.getByRole("link", { name: "team" }).click();
  await page.waitForURL("**/settings/team/users");
  await expect(panel.locator(".ask-q")).toBeVisible();
  // Show Me starts the walkthrough.
  await answer.getByRole("button", { name: "Show me" }).click();
  await expect(page.locator(".tour-card .tour-n")).toHaveText(/^1 of \d+$/, { timeout: 60_000 });
  await page.keyboard.press("Escape");
  await expect(page.locator(".tour")).toHaveCount(0);
  await expect(panel.locator(".ask-q")).toBeVisible();
});

test("a client reviewer can ask too, with no Show Me offered", async ({ page, frank }) => {
  await page.route("**/api/ai/ask-frank", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/x-ndjson",
      body: JSON.stringify({ type: "done", text: "Comment on the post. [Show me](showme:comments)" }) + "\n",
    }),
  );
  await frank.loginAsClient(page);
  await page.getByRole("button", { name: "Ask Frank", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "Ask Frank" });
  // A client's own things to try, and no teammate to pick.
  await expect(panel.locator("button.ask-try")).toHaveText(["How do I approve a post?", "How do I comment on one part of an image?", "Do I need an account to review posts?"]);
  await expect(panel.getByLabel("Pick a teammate")).toHaveCount(0);
  await panel.getByLabel("Ask Frank anything").fill("How do I comment?");
  await expect(panel.getByRole("button", { name: "Ask", exact: true })).toBeEnabled({ timeout: 20_000 });
  await panel.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(panel.locator(".ask-a")).toContainText("Comment on the post. Show me");
  await expect(panel.locator(".ask-a").getByRole("button", { name: "Show me" })).toHaveCount(0);
});

test("only people in the workspace can ask, and only with a question", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  const empty = await page.request.post(`${APP_URL}/api/ai/ask-frank`, { data: { agencyId: frank.agencyId, question: "  " } });
  expect(empty.status()).toBe(400);
  const elsewhere = await page.request.post(`${APP_URL}/api/ai/ask-frank`, {
    data: { agencyId: "00000000-0000-0000-0000-000000000000", question: "Hello?" },
  });
  expect(elsewhere.status()).toBe(403);
});

// Ask Frank its own button, Help the ?, and Search's last result asks Frank
// (direct instruction, 8 Dec 2026).
test("Ask Frank has its own button, Help is the ?, and Search can ask Frank", async ({ page, frank }) => {
  let asked: { question?: string; conversationId?: string } = {};
  await page.route("**/api/ai/ask-frank", async (route) => {
    asked = route.request().postDataJSON();
    await route.fulfill({ status: 200, contentType: "application/x-ndjson", body: JSON.stringify({ type: "done", text: "Three posts." }) + "\n" });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  const panel = page.getByRole("complementary", { name: "Ask Frank" });
  await page.getByRole("button", { name: "Ask Frank", exact: true }).click();
  await expect(panel.locator(".help-h")).toContainText("Ask Frank");
  // No title again under the header's (direct instruction, 8 Dec 2026).
  await expect(panel.locator(".ask-intro")).toHaveText("Ask how to do something in Frank, or about your team, clients, projects and posts.");
  await expect(panel.locator(".ask-home .help-title")).toHaveCount(0);
  await expect(panel.locator(".help-none")).toHaveText("No conversations yet. Ask below to start one.");
  // Try Asking (direct instruction, 8 Dec 2026): each puts its question in
  // the box; one names a teammate, picked from the team.
  const box = panel.getByLabel("Ask Frank anything");
  await expect(panel.locator("button.ask-try")).toHaveText([
    "Which posts are waiting for client approval, and which go live soonest?",
    "What have clients asked us to change this week?",
  ]);
  await panel.locator("button.ask-try").nth(1).click();
  await expect(box).toHaveValue("What have clients asked us to change this week?");
  await expect(box).toBeFocused();
  // A teammate picked shows in the sentence first, the box unchanged; the
  // sentence then puts it in the box (direct instruction, 8 Dec 2026).
  await box.fill("");
  await panel.getByLabel("Pick a teammate").selectOption({ label: "E2E Staff" });
  await expect(panel.getByLabel("Pick a teammate")).toHaveValue("E2E Staff");
  await expect(box).toHaveValue("");
  await panel.locator(".ask-try-who").click({ position: { x: 10, y: 10 } });
  await expect(box).toHaveValue("What is E2E Staff working on, and what's waiting on them?");
  await expect(box).toBeFocused();
  await box.fill("");
  // Help: its topics, and no box (direct instruction, 8 Dec 2026).
  await page.getByRole("button", { name: "Help", exact: true }).click();
  await expect(panel.locator(".help-h")).toContainText("Help");
  await expect(panel).toContainText("Explore Topics");
  await expect(box).toHaveCount(0);
  await expect(panel.locator(".ask-intro")).toHaveText("Find out how to do something in Frank: search the topics, or browse them below.");
  await page.getByRole("button", { name: "Help", exact: true }).click();
  await expect(panel).toBeHidden();

  // Typed in Search: Ask Frank last, asked as a new conversation.
  await page.getByLabel("Search pages, clients, projects and posts").fill("E2E posts waiting");
  const last = page.locator(".gsearch-hit").last();
  await expect(last).toHaveText(/“E2E posts waiting”\s*Ask Frank/);
  await last.click();
  await expect(panel.locator(".ask-q")).toHaveText("E2E posts waiting");
  await expect(panel.locator(".ask-a")).toContainText("Three posts.");
  expect(asked).toMatchObject({ question: "E2E posts waiting" });
  expect(asked.conversationId).toBeUndefined();
});
