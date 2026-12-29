"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SettingsHead } from "@/components/settings/SettingsHead";
import { threeLetterMonth } from "@/lib/short-date";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyMembership } from "@/hooks/use-my-membership";
import { useAgencyAiSettings } from "@/hooks/use-agency-ai-settings";
import { useAiUsage } from "@/hooks/use-ai-usage";
import { summariseUsage } from "@/lib/ai/usage";
import { TASK_LABELS } from "@/lib/admin/ai-usage";
import type { AiTask } from "@/lib/ai/run-ai-task";
import { seesAllClients } from "@/lib/roles";
import { errorMessage } from "@/lib/errors";
import { useAiPacks } from "@/hooks/use-ai-credits";
import { LARGE_WORKSPACE_POSTS, nearLimit } from "@/lib/ai/credits";
import { TopUpModal } from "@/components/settings/TopUpModal";

// Settings → AI Governance → Credit Usage (decided directly, 2 Nov 2026):
// this month's AI requests against the workspace's allowance, by day,
// feature and person. Requests only, never cost: Frank pays for the AI, the
// allowance is what a workspace needs to know. Owners and Admins only.
// And its top-ups (phase207, decided directly 10 Dec 2026): the packs
// bought and what's left, Top Up on a paid plan, and a notice from 80% of
// the allowance.

const num = (n: number) => n.toLocaleString("en");
const dayMonthYear = (iso: string) => threeLetterMonth(new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }));
const dayMonth = (d: Date) => threeLetterMonth(d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }));
const taskLabel = (t: string | null) => (t ? (TASK_LABELS[t as AiTask] ?? t) : "Earlier requests");

// Reads ?topup from the address, which a static page has to wait for. On
// its own, so the page around it isn't held back (it drew differently in
// the browser than on the server, a hydration error).
function TopUpAsked({ onAsked }: { onAsked: (asked: boolean) => void }) {
  const asked = useSearchParams().has("topup");
  useEffect(() => onAsked(asked), [asked, onAsked]);
  return null;
}

export default function CreditUsagePage() {
  const { data: agency } = useMyAgency();
  const { data: me, isLoading: meLoading } = useMyMembership(agency?.agencyId);
  const isAdmin = !!me && !me.client_id && seesAllClients(me.role);
  const { data: settings } = useAgencyAiSettings(isAdmin ? agency?.agencyId : undefined);
  const { data, isLoading, error } = useAiUsage(isAdmin);

  const s = useMemo(() => (data ? summariseUsage(data.rows, new Date(data.readAt)) : null), [data]);
  const cap = settings?.ai_monthly_request_cap;

  // Just paid: watched until Paddle's notification adds the pack.
  const [waitingFor, setWaitingFor] = useState<number | null>(null);
  const packs = useAiPacks(isAdmin, waitingFor !== null);
  const [now] = useState(() => Date.now());
  const live = (packs.data ?? []).filter((p) => new Date(p.expires_at).getTime() > now && p.used < p.requests);
  const credits = live.reduce((n, p) => n + p.requests - p.used, 0);
  const arrived = waitingFor !== null && (packs.data?.length ?? 0) > waitingFor;
  if (arrived) setWaitingFor(null);
  const canBuy = isAdmin && !!agency && agency.plan !== "free";
  // Opened from the AI limit message's link (?topup), or Top Up.
  const [asked, setAsked] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const [opened, setTopUp] = useState(false);
  const topUp = opened || asked;
  const closeTopUp = () => {
    setTopUp(false);
    if (asked) router.replace(pathname, { scroll: false });
  };

  return (
    <div className="pad creditusage">
      <Suspense>
        <TopUpAsked onAsked={setAsked} />
      </Suspense>
      <SettingsHead
        title="Credit Usage"
        description="How much of your monthly AI allowance has been used. For Owners and Admins."
      />
      {meLoading && <p className="sub">Frank is working…</p>}
      {!meLoading && !isAdmin && <p className="note">Only Owners and Admins can see Credit Usage.</p>}
      {isAdmin && (isLoading || cap === undefined) && !error && <p className="sub">Frank is working…</p>}
      {error && <p className="autherr">{errorMessage(error, "Couldn't load Credit Usage")}</p>}
      {isAdmin && s && cap !== undefined && (
        <>
          <div className="stats">
            <div className="stat">
              <div className="n">{num(s.used)}</div>
              <div className="l">Used this month</div>
            </div>
            <div className="stat">
              <div className={`n${s.used >= cap && credits === 0 ? " flag" : ""}`}>{num(Math.max(0, cap - s.used))}</div>
              <div className="l">Left, of {num(cap)}</div>
            </div>
            <div className="stat">
              <div className="n">{num(Math.round((s.used / Math.max(1, s.byDay.filter((d) => !d.future).length)) * 10) / 10)}</div>
              <div className="l">A day, on average</div>
            </div>
            <div className="stat">
              <div className="n">{dayMonth(s.resetsOn)}</div>
              <div className="l">Resets on</div>
            </div>
          </div>
          <div
            className="cu-meter"
            role="meter"
            aria-label="Allowance used"
            aria-valuemin={0}
            aria-valuemax={cap}
            aria-valuenow={Math.min(s.used, cap)}
            aria-valuetext={`${num(s.used)} of ${num(cap)} requests`}
          >
            <span className="an-bar-t">
              <i className={s.used >= cap * 0.9 && credits === 0 ? "bad" : ""} style={{ width: `${Math.min(100, (s.used / Math.max(1, cap)) * 100)}%` }} />
            </span>
            <span className="an-note">
              {s.used >= cap
                ? credits > 0
                  ? `The allowance is used up, so requests now come from your top-up credits (${num(credits)} left).`
                  : "The allowance is used up. Drafting and checks start again when it resets, or top up to carry on now."
                : `${Math.round((s.used / Math.max(1, cap)) * 100)}% used. Each draft, check, proofread or sorted client comment is one request. An Ask Frank question about your workspace's data is two once it has more than ${LARGE_WORKSPACE_POSTS} posts.`}
            </span>
          </div>

          {nearLimit({ used: s.used, allowance: cap, credits }) && s.used < cap && credits === 0 && (
            <div className="note warn cu-low" role="status">
              <span>
                {Math.round((s.used / Math.max(1, cap)) * 100)}% of this month&rsquo;s allowance is used.{" "}
                {canBuy
                  ? "Top up so drafting and checks carry on once it runs out."
                  : agency?.plan === "free"
                    ? "Choose a paid plan to top up."
                    : "It resets on the 1st."}
              </span>
              {canBuy && (
                <button type="button" className="btn sm primary" onClick={() => setTopUp(true)}>
                  Top Up
                </button>
              )}
            </div>
          )}

          <section className="an-sec">
            <div className="an-sec-h cu-topups-h">
              <h2>Top-up credits</h2>
              {packs.data && <span>{num(credits)} left</span>}
              {canBuy && (
                <button type="button" className="btn sm" onClick={() => setTopUp(true)}>
                  Top Up
                </button>
              )}
            </div>
            {waitingFor !== null && <p className="note cu-paid">Paid. Your requests arrive in a moment.</p>}
            {packs.error && <p className="autherr">{errorMessage(packs.error, "Couldn't load your top-ups")}</p>}
            {packs.data && packs.data.length === 0 && (
              <p className="an-note cu-topups-empty">
                {canBuy
                  ? "None yet. A pack of requests is used once the month's allowance runs out, carries over, and expires 12 months after you buy it."
                  : "Top-ups are for paid plans. Choose one in Settings → Billing → Plans."}
              </p>
            )}
            {packs.data && packs.data.length > 0 && (
              <div className="cu-packs">
                {packs.data.map((p) => {
                  const expired = new Date(p.expires_at).getTime() <= now;
                  const left = p.requests - p.used;
                  return (
                    <div className="srow" key={p.id}>
                      <span className="sl">
                        <b>{num(p.requests)} requests</b>
                        <span>Bought {dayMonthYear(p.bought_at)}</span>
                      </span>
                      <span className="cu-pack-r">
                        <span className="cu-pack-left">{expired ? "Expired" : left === 0 ? "Used up" : `${num(left)} left`}</span>
                        <span className="cu-pack-exp">
                          {expired ? "On" : "Expires"} {dayMonthYear(p.expires_at)}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="an-sec">
            <div className="an-sec-h">
              <h2>Day by day</h2>
              <span>{threeLetterMonth(new Date(data!.readAt).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }))}</span>
            </div>
            <DayChart days={s.byDay} />
          </section>

          <div className="an-cols">
            <section className="an-sec">
              <div className="an-sec-h">
                <h2>By feature</h2>
              </div>
              <Bars rows={s.byTask.map((t) => ({ label: taskLabel(t.task), value: t.requests }))} />
            </section>
            <section className="an-sec">
              <div className="an-sec-h">
                <h2>By person</h2>
              </div>
              <Bars rows={s.byPerson.map((p) => ({ label: data!.names[p.userId] ?? "Someone who has left", value: p.requests }))} />
            </section>
          </div>
        </>
      )}
      {topUp && canBuy && agency && (
        <TopUpModal
          agencyId={agency.agencyId}
          onClose={closeTopUp}
          onPaid={() => {
            closeTopUp();
            setWaitingFor(packs.data?.length ?? 0);
          }}
        />
      )}
    </div>
  );
}

function DayChart({ days }: { days: { day: number; requests: number; future: boolean }[] }) {
  const max = Math.max(1, ...days.map((d) => d.requests));
  return (
    <div className="cu-days" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
      {days.map((d) => (
        <span
          key={d.day}
          className={`an-trend-col${d.future ? " future" : ""}`}
          title={d.future ? undefined : `${d.day}: ${d.requests} ${d.requests === 1 ? "request" : "requests"}`}
        >
          {d.requests > 0 && <i style={{ height: `${(d.requests / max) * 100}%` }} />}
        </span>
      ))}
      {days.map((d) => (
        <span key={`l${d.day}`} className="an-trend-wk">
          {d.day === 1 || d.day % 5 === 0 ? d.day : ""}
        </span>
      ))}
    </div>
  );
}

function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  if (!rows.length) return <p className="an-note">Nothing yet this month.</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="an-bars">
      {rows.map((r) => (
        <div className="an-bar" key={r.label}>
          <span className="an-bar-l">{r.label}</span>
          <span className="an-bar-t">
            <i style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="an-bar-n">{num(r.value)}</span>
        </div>
      ))}
    </div>
  );
}
