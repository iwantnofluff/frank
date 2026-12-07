import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { runAiTask } from "@/lib/ai/run-ai-task";
import {
  ASK_FRANK_MODEL,
  NEEDS_DATA,
  askFrankBase,
  askFrankDataBase,
  askFrankDataQuestion,
  askFrankQuestion,
  type Asker,
  type AskTurn,
} from "@/lib/ai/ask-frank";
import { buildWorkspaceFacts, keepKnownLinks, pickDetailPosts } from "@/lib/ai/workspace-facts";
import { loadLatestCopy, loadWorkspaceFacts } from "@/lib/ai/load-workspace-facts";

// Ask Frank (phase147, direct instruction): anyone signed in to the
// workspace, its team or a client's people, asks about Frank and the answer
// streams back, one JSON line per event as Design with Frank's does. Logged
// as 'ask_frank', not counted towards the workspace's AI limit. As a guard
// on a free feature, one person can ask up to ASK_LIMIT a day.
//
// About the workspace's own data too (decided directly, 7 Dec 2026): when
// the Help step says a team member's question needs it (NEEDS_DATA, never
// shown), it's answered again on the workspace's own model from what they
// can see, read through their own session, and that request is counted
// ('ask_frank_data'). A client's people get Help answers only.
const ASK_LIMIT = 100;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    agencyId?: string;
    question?: string;
    history?: AskTurn[];
    path?: string;
    timeZone?: string;
  };
  const question = body.question?.trim().slice(0, 1000) ?? "";
  if (!body.agencyId || !question) return NextResponse.json({ error: "Ask a question first" }, { status: 400 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const { data: membership } = await supabase
    .from("memberships")
    .select("role, client_id")
    .eq("agency_id", body.agencyId)
    .eq("user_id", user.id)
    .is("removed_at", null)
    .not("accepted_at", "is", null)
    .order("client_id", { ascending: true, nullsFirst: true })
    .limit(1)
    .maybeSingle();
  if (!membership) return NextResponse.json({ error: "Only people in this workspace can ask Frank" }, { status: 403 });
  const asker: Asker = membership.client_id
    ? "client"
    : membership.role === "owner" || membership.role === "primary_owner"
      ? "owner"
      : membership.role === "admin"
        ? "admin"
        : "user";

  // The service role writes the usage (a client's people can't), and reads
  // today's count.
  const admin = createServiceRoleClient();
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const { count } = await admin
    .from("ai_usage_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("task", "ask_frank")
    .gte("created_at", dayStart.toISOString());
  if ((count ?? 0) >= ASK_LIMIT) {
    return NextResponse.json({ error: "You've asked Frank a lot today. Try again tomorrow, or browse the topics above." }, { status: 429 });
  }

  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((t) => (t?.role === "user" || t?.role === "frank") && typeof t.text === "string")
    .slice(-6);
  const prompt = [askFrankBase(), askFrankQuestion(asker, body.path ?? "/", history, question)];

  // "Today" is theirs: the time zone their browser is in.
  let timeZone = "UTC";
  try {
    if (body.timeZone) timeZone = new Intl.DateTimeFormat("en-GB", { timeZone: body.timeZone }).resolvedOptions().timeZone;
  } catch {
    // An unknown zone: UTC.
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: Record<string, unknown>) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        // The Help step's words are held until they can't be NEEDS_DATA.
        let held = "";
        let passing = false;
        const onHelpText = (text: string) => {
          if (passing) return send({ type: "text", text });
          held += text;
          const start = held.trimStart();
          if (start.length < NEEDS_DATA.length && NEEDS_DATA.startsWith(start)) return;
          if (start.startsWith(NEEDS_DATA)) return;
          passing = true;
          send({ type: "text", text: held });
        };
        const result = await runAiTask(admin, body.agencyId!, user.id, "ask_frank", prompt, [], onHelpText, ASK_FRANK_MODEL);
        if (!result.ok || !result.text) {
          send({ type: "error", error: result.error ?? "Frank didn't answer" });
          return;
        }
        if (!result.text.trim().startsWith(NEEDS_DATA)) {
          send({ type: "done", text: result.text });
          return;
        }
        if (asker === "client") {
          send({ type: "done", text: "I can only help with using Frank. Your agency can tell you about your posts and projects." });
          return;
        }

        // A data question: what they can see, on the workspace's model.
        send({ type: "status", text: "Looking through your workspace…" });
        // Analytics' figures for Owners and Admins, as its page is theirs.
        const rows = await loadWorkspaceFacts(supabase, body.agencyId!, { analytics: asker === "owner" || asker === "admin" });
        // Captions and comments word for word for the posts asked about.
        const asked = [...history.filter((t) => t.role === "user").map((t) => t.text), question].join("\n");
        const detail = pickDetailPosts(rows, asked);
        rows.copy = await loadLatestCopy(supabase, detail);
        const facts = buildWorkspaceFacts(rows, new Date(), timeZone, detail);
        const data = await runAiTask(
          admin,
          body.agencyId!,
          user.id,
          "ask_frank_data",
          [askFrankDataBase(), facts, askFrankDataQuestion(history, question)],
          [],
          (text) => send({ type: "text", text }),
        );
        if (!data.ok || !data.text) send({ type: "error", error: data.error ?? "Frank didn't answer" });
        else send({ type: "done", text: keepKnownLinks(data.text, rows), counted: true });
      } catch (e) {
        send({ type: "error", error: e instanceof Error ? e.message : "Frank didn't answer" });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
