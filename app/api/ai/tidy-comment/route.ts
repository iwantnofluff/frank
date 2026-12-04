import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runAiTask } from "@/lib/ai/run-ai-task";
import { ASK_FRANK_MODEL } from "@/lib/ai/ask-frank";
import { MAX_SPOKEN, buildTidyCommentPrompt, tidiedComment } from "@/lib/ai/tidy-comment";

// A spoken comment, tidied (phase192, decided directly): the team's only,
// as it's one of the workspace's monthly AI requests; a client or a review
// link's visitor dictates without it. On the smaller model Ask Frank uses,
// through runAiTask, so the limit and usage log apply.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { creativeId?: string; text?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const text = (body.text ?? "").trim();
  if (!body.creativeId || !text) return NextResponse.json({ error: "creativeId and text are required" }, { status: 400 });
  if (text.length > MAX_SPOKEN) return NextResponse.json({ error: "That's too long to tidy in one go." }, { status: 400 });

  // The post as the person sees it, then that they're on its team.
  const { data: post } = await supabase.from("creatives").select("agency_id").eq("id", body.creativeId).maybeSingle();
  if (!post) return NextResponse.json({ error: "This post isn't available" }, { status: 404 });
  const { data: membership } = await supabase
    .from("memberships")
    .select("client_id")
    .eq("agency_id", post.agency_id)
    .eq("user_id", user.id)
    .is("removed_at", null)
    .maybeSingle();
  if (!membership || membership.client_id !== null) {
    return NextResponse.json({ error: "Staff access required" }, { status: 403 });
  }

  const result = await runAiTask(supabase, post.agency_id as string, user.id, "tidy_comment", buildTidyCommentPrompt(text), [], undefined, ASK_FRANK_MODEL);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ text: tidiedComment(result.text ?? "", text) });
}
