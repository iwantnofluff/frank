import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runAiTask } from "@/lib/ai/run-ai-task";
import { ASK_FRANK_MODEL } from "@/lib/ai/ask-frank";
import { buildDetectLanguagePrompt, enoughToDetect, parseDetectedLanguage } from "@/lib/ai/detect-language";

// A post's language from its words (phase188, decided directly: Frank's
// AI). Asked after its copy, Text on Image or VO is saved, by the team,
// and only while its language is still blank: it never changes one someone
// picked, and once filled it isn't asked again (one small request a post,
// counted towards the monthly limit, on the smaller model Ask Frank uses).
// Too few words to tell, or an answer not on the list: left blank.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { creativeId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const { creativeId } = body;
  if (!creativeId) return NextResponse.json({ error: "creativeId is required" }, { status: 400 });

  // The post as the person sees it (its own rules), then that they're on
  // its workspace's team.
  const { data: creative } = await supabase
    .from("creatives")
    .select("id, agency_id, language, slide_text, voiceover")
    .eq("id", creativeId)
    .maybeSingle();
  if (!creative) return NextResponse.json({ error: "Couldn't load this post" }, { status: 404 });
  if (creative.language) return NextResponse.json({ skipped: true, reason: "already_set", language: creative.language });
  const { data: membership } = await supabase
    .from("memberships")
    .select("client_id")
    .eq("agency_id", creative.agency_id)
    .eq("user_id", user.id)
    .is("removed_at", null)
    .maybeSingle();
  if (!membership || membership.client_id !== null) {
    return NextResponse.json({ error: "Staff access required" }, { status: 403 });
  }

  const { data: latestCopy } = await supabase
    .from("copy_versions")
    .select("fields")
    .eq("creative_id", creativeId)
    .order("version_no", { ascending: false })
    .limit(1)
    .maybeSingle();
  const words = [
    ...Object.values((latestCopy?.fields ?? {}) as Record<string, string>),
    ...(((creative.slide_text as string[] | null) ?? [])),
    (creative.voiceover as string | null) ?? "",
  ]
    .filter((t) => typeof t === "string" && t.trim())
    .join("\n\n");
  if (!enoughToDetect(words)) return NextResponse.json({ skipped: true, reason: "too_few_words" });

  const result = await runAiTask(supabase, creative.agency_id as string, user.id, "detect_language", buildDetectLanguagePrompt(words), [], undefined, ASK_FRANK_MODEL);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  const language = parseDetectedLanguage(result.text ?? "");
  if (!language) return NextResponse.json({ skipped: true, reason: "unknown" });

  // Only while still blank: someone picking one meanwhile wins.
  const { data: saved, error } = await supabase
    .from("creatives")
    .update({ language })
    .eq("id", creativeId)
    .is("language", null)
    .select("id");
  if (error) return NextResponse.json({ error: "Couldn't save the language" }, { status: 500 });
  return NextResponse.json({ language, saved: (saved ?? []).length > 0 });
}
