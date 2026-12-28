import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchMonthHealth, healthIn, monthKey } from "./month-health.ts";
import type { ProjectHealth } from "./project-health.ts";
import { dateKey, nextMonthNow } from "./calendar-weeks.ts";
import { STAGE } from "./stage-labels.ts";
import { dayIn, momentIn } from "./time-zone.ts";

// A project's health for the month its page opens on, worked out on the
// server as the page is asked for and sent with it (reported directly, 26
// Dec 2026: the score still came in after the page). It takes every post
// planned in the workspace that month to score one project, which the
// browser had to be sent first; now it's sent the score. Through the
// person's own session, and the team's only. Null with anything amiss: the
// browser then reads it itself.
export interface HealthSeed {
  month: string; // monthKey
  health: ProjectHealth;
}

export async function healthSeed(supabase: SupabaseClient, projectId: string, askedMonth: string | null, zone: string | null): Promise<HealthSeed | null> {
  try {
    const now = new Date();
    const tz = zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    // "2027-03-01T00:00:00" (parseMonthParam).
    const [y, m] = askedMonth?.split("-").map(Number) ?? [];
    const { year, month } = y && m ? { year: y, month: m - 1 } : await opensOn(supabase, projectId, tz, now);
    const within = { start: momentIn(tz, year, month, 1), end: momentIn(tz, year, month + 1, 1) };
    const shown = new Date(year, month, 1);
    const [staff, data] = await Promise.all([isTeam(supabase), fetchMonthHealth(supabase, shown, within)]);
    if (!staff) return null;
    for (const p of data.posts) {
      if (p.scheduledAt || !p.dueOn) continue;
      const [dy, dm, dd] = p.dueOn.split("-").map(Number);
      p.dueBy = momentIn(tz, dy, dm - 1, dd, 23, 59, 59).toISOString();
    }
    return { month: monthKey(shown), health: healthIn(data, projectId, shown, now, within) };
  } catch (e) {
    console.error("A project's health wasn't sent with its page", projectId, (e as Error).message);
    return null;
  }
}

// The month its table opens on with none asked for, as the browser decides it
// (openingMonth): next month once it has this week and a post to come.
async function opensOn(supabase: SupabaseClient, projectId: string, tz: string, now: Date): Promise<{ year: number; month: number }> {
  const today = dayIn(tz, now);
  const next = nextMonthNow(today);
  const its = (d: Date) => ({ year: d.getFullYear(), month: d.getMonth() });
  if (!next) return its(today);
  const at = (d: Date) => momentIn(tz, d.getFullYear(), d.getMonth(), d.getDate()).toISOString();
  const { data } = await supabase
    .from("creatives")
    .select("id")
    .eq("project_id", projectId)
    .is("archived_at", null)
    .neq("stage", STAGE.cancelled)
    .or(`and(scheduled_at.gte.${at(next.from)},scheduled_at.lt.${at(next.to)}),and(scheduled_at.is.null,due_on.gte.${dateKey(next.from)},due_on.lt.${dateKey(next.to)})`)
    .limit(1);
  return its(data?.length ? next.month : today);
}

async function isTeam(supabase: SupabaseClient): Promise<boolean> {
  const userId = (await supabase.auth.getClaims()).data?.claims.sub;
  if (!userId) return false;
  const { data } = await supabase
    .from("memberships")
    .select("id")
    .eq("user_id", userId)
    .is("client_id", null)
    .is("removed_at", null)
    .not("accepted_at", "is", null)
    .limit(1);
  return !!data?.length;
}
