"use client";

import { useEffect, useRef, useState } from "react";
import { ComputerLink } from "@/components/ui/ComputerLink";
import {
  useKnowledgeEntries,
  type KnowledgeEntryRow,
} from "@/hooks/use-knowledge-entries";
import { useMonthlyStrategies } from "@/hooks/use-monthly-strategy";
import {
  useRefreshStrategyOverview,
  useStrategyOverviews,
  type StrategyOverviewRow,
} from "@/hooks/use-strategy-overviews";
import { filledFields, monthOf } from "@/lib/monthly-strategy";
import { isPendingNote } from "@/lib/knowledge-sections";
import {
  audienceGroups,
  monthBoxLabel,
  monthSection,
  monthSource,
  overviewHash,
  overviewItems,
  overviewParagraphs,
  overviewStyle,
  sectionSource,
  toneLines,
} from "@/lib/strategy-overview";

// The brand at a glance on a client's page (direct instruction: so whoever
// opens it is reminded of the brand before they start on it): its Tone of
// Voice, Target Audience and Prioritised Features from the client's
// Knowledge, with See All opening that section in Discovery. Called
// Strategy Overview (direct instruction), with a fourth box: this month's
// strategy (phase78, "Oct 2026 Strategy"), See All opening Knowledge →
// Strategy.
//
// Each box is a snapshot (phase83, decided directly): an overview Frank
// writes from everything in it, rewritten the first time someone on the
// team opens the client after it changes. Until there is one (and for
// anyone if Frank can't write it), the box shows its first entry instead.
// The boxes are a fixed height (direct instruction); an overview longer
// than its box shows in full, in its paragraphs, while it's hovered or
// focused.
const BOXES = [
  { key: "tone", label: "Tone of Voice" },
  { key: "audience", label: "Target Audience" },
  { key: "features", label: "Prioritised Features" },
] as const;

export function BrandReminder({
  clientId,
  canEdit,
}: {
  clientId: string;
  canEdit: boolean;
}) {
  const { data: entries, isPending, isError } = useKnowledgeEntries(clientId);
  const strategies = useMonthlyStrategies(clientId);
  const overviews = useStrategyOverviews(clientId);
  if (isError) return null;
  const discovery = `/clients/${clientId}/settings/knowledge`;
  return (
    <section className="brandrem" aria-label="Strategy Overview">
      <div className="secthead">
        <h2>Strategy Overview</h2>
      </div>
      <div className="brandrem-grid">
        {BOXES.map((b) => {
          // Not a note still reading Pending (phase172): until one's
          // written, the box says there's nothing yet.
          const list = (entries ?? []).filter((e) => e.section === b.key && !isPendingNote(e));
          const head = (
            <div className="brandrem-h">
              <b>{b.label}</b>
              {list.length > 0 && (
                <ComputerLink
                  href={`${discovery}#kb-${b.key}`}
                  className="brandrem-all"
                >
                  See All
                </ComputerLink>
              )}
            </div>
          );
          return (
            <div className="brandrem-box" key={b.key}>
              {head}
              {isPending ? (
                <p className="brandrem-empty">Frank is working…</p>
              ) : list.length === 0 ? (
                <p className="brandrem-empty">
                  Nothing here yet.
                  {canEdit && (
                    <>
                      {" "}
                      <ComputerLink href={`${discovery}#kb-${b.key}`}>
                        Add it in Discovery
                      </ComputerLink>
                    </>
                  )}
                </p>
              ) : (
                <Overview
                  clientId={clientId}
                  section={b.key}
                  head={head}
                  source={sectionSource(list)}
                  overviews={overviews.data}
                  canRefresh={canEdit}
                  fallback={<Preview list={list} />}
                />
              )}
            </div>
          );
        })}
        <ThisMonth
          clientId={clientId}
          canEdit={canEdit}
          query={strategies}
          overviews={overviews.data}
        />
      </div>
    </section>
  );
}

// A box's overview: the one written, rewritten (by the team's visit) when
// what it's from has changed; the box's first entry until there is one.
function Overview({
  clientId,
  section,
  head,
  source,
  overviews,
  canRefresh,
  fallback,
}: {
  clientId: string;
  section: string;
  // The box's title and See All, repeated over the full overview.
  head: React.ReactNode;
  source: string;
  overviews: StrategyOverviewRow[] | undefined;
  canRefresh: boolean;
  fallback: React.ReactNode;
}) {
  const refresh = useRefreshStrategyOverview(clientId);
  const hash = overviewHash(source, section);
  const written = overviews?.find((o) => o.section === section);
  const stale = !!overviews && written?.source_hash !== hash;
  // Asked once for each version of what it's from, not on every render.
  const asked = useRef<string | null>(null);
  const { mutate } = refresh;
  useEffect(() => {
    if (!canRefresh || !stale || asked.current === hash) return;
    asked.current = hash;
    mutate(section);
  }, [canRefresh, stale, hash, section, mutate]);

  if (written) {
    // Prioritised Features as a numbered list (direct instruction), Target
    // Audience as its groups and Tone of Voice as short lines (2 Dec 2026);
    // one written before as paragraphs shows as those until it's rewritten.
    const style = overviewStyle(section);
    const items = style === "list" ? overviewItems(written.overview) : null;
    const groups = style === "audience" ? audienceGroups(written.overview) : null;
    const lines = style === "tone" ? toneLines(written.overview) : null;
    const paragraphs = items ? (
      <ol className="brandrem-list">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ol>
    ) : groups ? (
      <ul className="brandrem-tg">
        {groups.map((g, i) => (
          <li key={i}>
            <b>{g.label}</b>
            <span>{g.text}</span>
          </li>
        ))}
      </ul>
    ) : lines ? (
      <ul className="brandrem-punch">
        {lines.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
    ) : (
      overviewParagraphs(written.overview).map((p, i) => <p key={i}>{p}</p>)
    );
    return (
      <>
        {/* Focusable, so the full overview opens from the keyboard too. */}
        <div className="brandrem-ov" tabIndex={0}>
          {paragraphs}
        </div>
        {stale && refresh.isPending && (
          <p className="brandrem-also ai-working">Frank is updating this…</p>
        )}
        <div className="brandrem-full" aria-hidden="true">
          {head}
          <div className="brandrem-ov">{paragraphs}</div>
        </div>
      </>
    );
  }
  if (refresh.isPending)
    return <p className="brandrem-empty ai-working">Frank is writing an overview…</p>;
  return <>{fallback}</>;
}

// A month's strategy: its filled fields, the first few lines of each.
// Opens on the latest month with one, even one still to come, and steps
// through the others with its arrows (direct instruction, 28 Nov 2026);
// with none, this month.
function ThisMonth({
  clientId,
  canEdit,
  query,
  overviews,
}: {
  clientId: string;
  canEdit: boolean;
  query: ReturnType<typeof useMonthlyStrategies>;
  overviews: StrategyOverviewRow[] | undefined;
}) {
  // The months written, oldest first: not archived ones, as the Strategy
  // page's Active list.
  const months = (query.data ?? [])
    .filter((r) => !r.archived_at && filledFields(r).length > 0)
    .map((r) => r.month)
    .sort();
  const [picked, setPicked] = useState<string | null>(null);
  const month =
    picked && months.includes(picked) ? picked : (months[months.length - 1] ?? monthOf(new Date(query.dataUpdatedAt || 0)));
  const at = months.indexOf(month);
  const row = query.data?.find((r) => r.month === month);
  const filled = filledFields(row);
  const href = `/clients/${clientId}/settings/strategy`;
  const head = (
    <div className="brandrem-h">
      {/* "Oct 2026 Strategy" here only (direct instruction). */}
      <b>{query.data ? monthBoxLabel(month) : "This Month"}</b>
      {months.length > 1 && (
        <span className="brandrem-step">
          <button
            type="button"
            aria-label="Previous month's strategy"
            disabled={at <= 0}
            onClick={() => setPicked(months[at - 1])}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Next month's strategy"
            disabled={at < 0 || at >= months.length - 1}
            onClick={() => setPicked(months[at + 1])}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        </span>
      )}
      {filled.length > 0 && (
        <ComputerLink href={href} className="brandrem-all">
          See All
        </ComputerLink>
      )}
    </div>
  );
  return (
    <div className="brandrem-box">
      {head}
      {query.isPending ? (
        <p className="brandrem-empty">Frank is working…</p>
      ) : filled.length === 0 ? (
        <p className="brandrem-empty">
          No strategy for this month yet.
          {canEdit && (
            <>
              {" "}
              <ComputerLink href={href}>Add it in Strategy</ComputerLink>
            </>
          )}
        </p>
      ) : (
        <Overview
          key={month}
          clientId={clientId}
          section={monthSection(month)}
          head={head}
          source={monthSource(row)}
          overviews={overviews}
          canRefresh={canEdit}
          fallback={
            <div className="brandrem-first brandrem-month">
              {filled.slice(0, 3).map((f) => (
                <div key={f.key}>
                  <b>{f.label}</b>
                  <p>{f.value}</p>
                </div>
              ))}
              {filled.length > 3 && (
                <p className="brandrem-also">
                  Also:{" "}
                  {filled
                    .slice(3)
                    .map((f) => f.label)
                    .join(" · ")}
                </p>
              )}
            </div>
          }
        />
      )}
    </div>
  );
}

// The first entry, its words cut to a few lines; then the others by name.
function Preview({ list }: { list: KnowledgeEntryRow[] }) {
  const [first, ...rest] = list;
  const shown = rest.slice(0, 3);
  const more = rest.length - shown.length;
  return (
    <>
      <div className="brandrem-first">
        {first.title && <b>{first.title}</b>}
        {first.kind === "text" && first.body ? (
          <p>{first.body}</p>
        ) : (
          <p className="brandrem-kind">
            {first.kind === "link" ? "A link" : "A file"}
          </p>
        )}
      </div>
      {shown.length > 0 && (
        <p className="brandrem-also">
          Also: {shown.map((e) => e.title || "Untitled").join(" · ")}
          {more > 0 && ` · ${more} more`}
        </p>
      )}
    </>
  );
}
