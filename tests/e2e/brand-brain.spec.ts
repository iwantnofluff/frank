import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// The concept generator's brand brain (direct instruction, 29 Nov 2026):
// Discovery's areas, with a panel naming those the generator needs that
// have nothing written yet, for the team on Agency and Enterprise only.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("Discovery says what the concept generator still needs, on Agency and above only", async ({ page, browser, frank }) => {
  test.setTimeout(120_000);
  await frank.loginAsStaff(page);
  const url = `${APP_URL}/clients/${frank.clientId}/settings/knowledge`;

  // Below Agency (Starter): no panel.
  await admin.from("agencies").update({ plan: "starter" }).eq("id", frank.agencyId);
  await page.goto(url);
  await expect(page.locator("#kb-proof_bank .panel-h b")).toHaveText("Proof Bank", { timeout: 20_000 });
  await expect(page.locator(".kb-gate")).toHaveCount(0);

  // On Agency: every required area named (the default Primary and
  // Secondary TG notes read Pending, so Target Audience counts as empty).
  await admin.from("agencies").update({ plan: "agency" }).eq("id", frank.agencyId);
  await page.goto(url);
  const gate = page.locator(".kb-gate");
  await expect(gate).toContainText("Before Frank can suggest concepts", { timeout: 20_000 });
  await expect(gate.locator("a")).toHaveText(["About", "Vision and Mission", "Prioritised Features", "Target Audience", "Tone of Voice", "Competitors", "Online Presence"]);

  // Writing one in takes it off the list.
  const vision = page.locator("#kb-vision_mission");
  await vision.getByRole("button", { name: "Write Note" }).click();
  await vision.getByPlaceholder("Title").fill("Mission");
  await vision.locator("textarea").fill("Make green tea the everyday drink.");
  await vision.getByRole("button", { name: "Save" }).click();
  await expect(vision).toContainText("Make green tea the everyday drink.");
  await expect(gate.locator("a", { hasText: "Vision and Mission" })).toHaveCount(0);

  // Everything written: ready.
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("knowledge_entries").update({ body: "Office workers, 25 to 40." }).eq("client_id", frank.clientId).eq("title", "Primary TG");
  await admin.from("knowledge_entries").insert(
    ["about", "features", "tone", "competitors", "online_presence"].map((section) => ({
      agency_id: frank.agencyId,
      client_id: frank.clientId,
      section,
      kind: "text",
      title: section,
      body: "Written.",
      author_id: staffId,
    })),
  );
  await page.goto(url);
  await expect(gate).toContainText("Ready for concepts", { timeout: 20_000 });

  // A client never sees it.
  const ctx = await browser.newContext();
  const c = await ctx.newPage();
  await frank.loginAsClient(c);
  await c.goto(url);
  await expect(c.locator("#kb-about .panel-h b")).toHaveText("About", { timeout: 20_000 });
  await expect(c.locator(".kb-gate")).toHaveCount(0);
  await ctx.close();
});
