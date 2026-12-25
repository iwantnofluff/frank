import type { SupabaseClient } from "@supabase/supabase-js";
import { generateDraft, type AiUsage } from "./generate-draft";
import type { Attachment } from "./attachment";
import { isReadOnly } from "@/lib/plans";
import { creditDecision, type AllowanceStatus } from "./credits";

export interface AiTaskResult {
  ok: boolean;
  status: number;
  text?: string;
  error?: string;
}

// Shared by every route that calls a provider on an agency's behalf
// (app/api/ai/draft, app/api/ai/wiifm-note) — loads the agency's
// configured model and cap, enforces the cap before calling anything,
// calls the model, and logs the usage event only on success (a failed
// provider call shouldn't count against the cap). The caller is
// responsible for its own staff-membership check first — this assumes
// that's already happened.
// Which feature a request is for (phase130), recorded with its usage.
export type AiTask =
  | "copy_chat"
  | "design_direction"
  | "proofread"
  | "check"
  | "check_creative"
  | "check_design"
  | "wiifm_note"
  | "voice_post"
  | "strategy_overview"
  | "classify_comment"
  // Check VO and Text on Image (phase159).
  | "check_vo"
  // Check the Month (phase173).
  | "month_review"
  // The concept generator (phase176): plan, write, critic.
  | "concept_plan"
  | "concept_write"
  | "concept_critic"
  // A post's language from its copy (phase188), and the one-off filling
  // in of the posts there were before it (phase190), not counted.
  | "detect_language"
  | "detect_language_backfill"
  // A spoken comment, tidied (phase192).
  | "tidy_comment"
  // Ask Frank (phase147): logged, never counted towards the limit.
  | "ask_frank"
  // Ask Frank about the workspace's data (phase203): counted.
  | "ask_frank_data"
  // A client's Report (phase239): one post's analysis, and what next.
  | "post_analysis"
  | "report_recommendations"
  | "report_insights";

// Requests logged but left out of the monthly limit (decided directly:
// Ask Frank is help, free to the workspace).
// The one-off language fill (decided directly, phase190) neither.
const UNCOUNTED_TASKS: AiTask[] = ["ask_frank", "detect_language_backfill"];

// At the limit, with nothing left to top up from. Shown as it is, and with
// a Top Up link where it's shown (components/ai/AiErrorText.tsx).
export function limitMessage(allowance: number): string {
  return `This workspace has used its ${allowance.toLocaleString("en")} AI requests for this month. Owners and Admins can top up in Settings → AI Governance → Credit Usage, or it resets on the 1st.`;
}

export async function runAiTask(
  supabase: SupabaseClient,
  agencyId: string,
  userId: string,
  task: AiTask,
  // One string, or parts (copy chat): every part but the last is the same
  // across a conversation's messages, so a provider can keep it.
  prompt: string | string[],
  attachments: Attachment[] = [],
  // The answer as it's written (Design with Frank), where the model can.
  onText?: (text: string) => void,
  // A model of the feature's own rather than the workspace's (Ask Frank's
  // smaller one).
  model?: string,
  // What it counts for (phase207): 2 for an Ask Frank data question in a
  // large workspace.
  weight: 1 | 2 = 1,
): Promise<AiTaskResult> {
  const { data: agency, error: agencyError } = await supabase
    .from("agencies")
    .select("ai_default_model, plan, trial_ends_at")
    .eq("id", agencyId)
    .single();
  if (agencyError || !agency) {
    return { ok: false, status: 500, error: "Couldn't load this workspace" };
  }
  // Free's trial over (phase41): read-only, so nothing new is drafted.
  if (isReadOnly(agency.plan, agency.trial_ends_at)) {
    return {
      ok: false,
      status: 403,
      error: "Your workspace's free trial has ended, so Frank is read-only. Choose a plan in Settings → Billing → Plans to carry on.",
    };
  }

  // What counts: every request but the uncounted kind (Ask Frank), which
  // isn't held to the limit either. The month's allowance first, then
  // top-up credits (phase207).
  const counted = !UNCOUNTED_TASKS.includes(task);
  let fromCredits = 0;
  if (counted) {
    const { data: rows, error: statusError } = await supabase.rpc("ai_allowance_status", { p_agency: agencyId });
    const status = (rows as AllowanceStatus[] | null)?.[0];
    if (statusError || !status) {
      return { ok: false, status: 500, error: "Couldn't check this workspace's usage" };
    }
    const decision = creditDecision(status, weight);
    if (!decision.allowed) {
      return { ok: false, status: 429, error: limitMessage(status.allowance) };
    }
    fromCredits = decision.fromCredits;
  }

  let text: string;
  let usage: AiUsage | undefined;
  try {
    ({ text, usage } = await generateDraft(model ?? agency.ai_default_model, prompt, attachments, onText));
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err instanceof Error ? err.message : "The AI provider request failed",
    };
  }

  const { error: logError } = await supabase
    .from("ai_usage_events")
    .insert({
      agency_id: agencyId,
      user_id: userId,
      model: model ?? agency.ai_default_model,
      task,
      input_tokens: usage?.input ?? null,
      cache_read_tokens: usage?.cacheRead ?? null,
      output_tokens: usage?.output ?? null,
      weight,
      from_credits: fromCredits,
    });
  if (logError) {
    // The call already succeeded and the caller is waiting on its result —
    // an un-logged usage event undercounts the cap slightly, far less
    // harmful than throwing away a result the agency already effectively
    // paid for.
    console.error("ai_usage_events insert failed", logError);
  }
  // Past the allowance: spent from the soonest-expiring packs. Not spent
  // (another request took the last at the same moment) is logged, not
  // charged to this one, whose answer is already made.
  if (fromCredits > 0) {
    const { data: spent, error: spendError } = await supabase.rpc("use_ai_credits", { p_agency: agencyId, p_n: fromCredits });
    if (spendError || spent !== true) console.error("use_ai_credits failed", spendError ?? "not enough left");
  }

  return { ok: true, status: 200, text };
}
