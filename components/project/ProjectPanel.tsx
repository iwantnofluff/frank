"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePresence } from "@/hooks/use-presence";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { useProjectActivity, type ActivityRow } from "@/hooks/use-project-activity";
import {
  useDiscussionActions,
  useMarkDiscussionRead,
  useProjectDiscussion,
  useProjectTeam,
  type DiscussionMessage,
  type TeamMember,
} from "@/hooks/use-project-discussion";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useActivitySide } from "@/hooks/use-activity-side";
import { WhoFrom } from "@/components/ui/WhoFrom";
import { activityLine, namesPost } from "@/lib/project-activity";
import { errorMessage } from "@/lib/errors";
import { BRAND } from "@/lib/brand";
import { MentionPicker, MentionText, useMentions } from "@/components/ui/mentions";

export type ProjectPanelView = "activity" | "discussion";

// A project's Activity log and Discussion (phase84, direct instruction,
// after monday.com's board panel): from the project's "…" menu, in a panel
// from the right with the Help panel's shell and motion. The team only.
export function ProjectPanel({
  projectId,
  projectName,
  clientName,
  view,
  onClose,
}: {
  projectId: string;
  projectName: string;
  // For the Activity Log's lines from the client's side.
  clientName: string | null;
  view: ProjectPanelView | null;
  onClose: () => void;
}) {
  const pop = usePresence(view);
  if (!pop.shown) return null;
  const shown = pop.shown;
  // "Q4 Social Activity Log" (direct instruction), after Frank's mark.
  const title = `${projectName} ${shown === "activity" ? "Activity Log" : "Discussion"}`;
  return (
    <aside
      className={`helppanel ppanel${pop.isOpen ? " is-open" : ""}`}
      aria-label={shown === "activity" ? "Activity log" : "Discussion"}
    >
      <div className="help-h">
        {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG */}
        <img className="help-mark" src={BRAND.logomark} alt="" aria-hidden="true" />
        <b className="pj-title">{title}</b>
        <button type="button" className="help-ib" aria-label="Close" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="help-b">
        {shown === "activity" ? <Activity projectId={projectId} clientName={clientName} /> : <Discussion projectId={projectId} />}
      </div>
    </aside>
  );
}

// "Today", "Yesterday", or "Fri 9 Oct".
function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function Activity({ projectId, clientName }: { projectId: string; clientName: string | null }) {
  const q = useProjectActivity(projectId, true);
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);
  if (q.isPending) return <p className="pj-empty">Frank is working…</p>;
  if (q.isError) return <p className="pj-err">{errorMessage(q.error, "Couldn't load the activity")}</p>;
  if (!rows.length) return <p className="pj-empty">Nothing has happened here yet.</p>;
  // One card per day, as Updates lists versions (direct instruction): the
  // day in the card's header, its entries as rows under it.
  const days: { day: string; rows: ActivityRow[] }[] = [];
  for (const r of rows) {
    const day = dayLabel(r.at);
    if (days[days.length - 1]?.day === day) days[days.length - 1].rows.push(r);
    else days.push({ day, rows: [r] });
  }
  return (
    <div className="pj-activity">
      {days.map((d) => (
        <section className="panel pj-daycard" key={d.day} aria-label={d.day}>
          <div className="panel-h">
            <b>{d.day}</b>
            <span className="sync">{d.rows.length}</span>
          </div>
          {d.rows.map((r, i) => (
            <ActivityItem row={r} clientName={clientName} key={`${r.at}-${r.kind}-${i}`} />
          ))}
        </section>
      ))}
      {q.hasNextPage && (
        <button type="button" className="btn sm pj-more" disabled={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
          {q.isFetchingNextPage ? "Loading…" : "Show earlier"}
        </button>
      )}
    </div>
  );
}

function ActivityItem({ row, clientName }: { row: ActivityRow; clientName: string | null }) {
  const line = activityLine(row);
  const from = useActivitySide()(row, clientName);
  const post = namesPost(row.kind, row.creative_name) ? row.creative_name : null;
  return (
    <div className="pj-act">
      <p>
        {line.who && <><WhoFrom name={line.who} from={from} />{" "}</>}
        {line.before}
        {post &&
          (row.creative_id ? (
            <Link href={`/creatives/${row.creative_id}`} className="pj-post">
              {post}
            </Link>
          ) : (
            <span className="pj-post">{post}</span>
          ))}
        {line.after}
      </p>
      <span className="pj-time">{timeOf(row.at)}</span>
    </div>
  );
}

function Discussion({ projectId }: { projectId: string }) {
  const q = useProjectDiscussion(projectId, true);
  const team = useProjectTeam(projectId, true);
  const { data: me } = useCurrentUser();
  // Everyone's new messages, as they're posted.
  useLiveUpdates(`discussion:${projectId}`, [{ table: "project_discussion", filter: `project_id=eq.${projectId}` }], [
    ["project-discussion", projectId],
  ]);
  const threads = useMemo(() => {
    const all = q.data ?? [];
    // Newest thread first, its replies oldest first under it. A deleted
    // message goes, box and all (direct instruction); only a deleted
    // thread that still has replies keeps its line, so they make sense.
    return all
      .filter((m) => !m.parent_id)
      .reverse()
      .map((t) => ({ thread: t, replies: all.filter((m) => m.parent_id === t.id && !m.deleted_at) }))
      .filter(({ thread, replies }) => !thread.deleted_at || replies.length > 0);
  }, [q.data]);
  // Pinned threads first, under their own heading, the latest pinned at the
  // top (phase230, decided directly 21 Dec 2026); then the rest as before.
  const pinned = threads
    .filter(({ thread }) => thread.pinned_at)
    .sort((a, b) => (b.thread.pinned_at ?? "").localeCompare(a.thread.pinned_at ?? ""));
  const rest = threads.filter(({ thread }) => !thread.pinned_at);
  // Read while it's open: the count on its icon clears, and stays clear as
  // messages arrive (phase230).
  const markRead = useMarkDiscussionRead(projectId);
  const seen = q.data?.length ?? -1;
  useEffect(() => {
    if (seen >= 0) markRead.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per change in what's there
  }, [seen]);
  const renderThread = ({ thread, replies }: (typeof threads)[number]) => (
    <div className={`pj-thread${thread.pinned_at ? " pinned" : ""}`} key={thread.id}>
      <Message projectId={projectId} message={thread} mine={thread.author_id === me?.id} team={team.data ?? []} />
      {replies.map((r) => (
        <div className="pj-reply" key={r.id}>
          <Message projectId={projectId} message={r} mine={r.author_id === me?.id} team={team.data ?? []} />
        </div>
      ))}
      <div className="pj-reply">
        <Composer projectId={projectId} parentId={thread.id} team={team.data ?? []} placeholder="Write a reply and mention others with @" small />
      </div>
    </div>
  );

  return (
    <div className="pj-disc">
      <Composer projectId={projectId} parentId={null} team={team.data ?? []} placeholder="Write an update and mention others with @" />
      {q.isPending ? (
        <p className="pj-empty">Frank is working…</p>
      ) : q.isError ? (
        <p className="pj-err">{errorMessage(q.error, "Couldn't load the discussion")}</p>
      ) : threads.length === 0 ? (
        <p className="pj-empty">No discussion yet. Start one above; only your team sees it.</p>
      ) : (
        <>
          {pinned.length > 0 && (
            <section className="pj-pinned" aria-label="Pinned">
              <div className="pj-sec-h">Pinned</div>
              {pinned.map(renderThread)}
            </section>
          )}
          {pinned.length > 0 && rest.length > 0 && <div className="pj-sec-h">Everything else</div>}
          {rest.map(renderThread)}
        </>
      )}
    </div>
  );
}

function Message({
  projectId,
  message,
  mine,
  team,
}: {
  projectId: string;
  message: DiscussionMessage;
  mine: boolean;
  team: TeamMember[];
}) {
  const { remove, pin } = useDiscussionActions(projectId);
  // A thread, not a reply, can be pinned, by anyone on the team.
  const pinnable = !message.parent_id && !message.deleted_at;
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const initials = (message.author_name ?? "?")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="pj-msg">
      <span className="pj-av" aria-hidden="true">
        {initials}
      </span>
      <div className="pj-msg-b">
        <div className="pj-msg-h">
          <b>{message.author_name ?? "Someone"}</b>
          <span title={new Date(message.created_at).toLocaleString("en-GB")}>
            {dayLabel(message.created_at)}, {timeOf(message.created_at)}
          </span>
          {message.edited_at && !message.deleted_at && <span>· Edited</span>}
          {message.pinned_at && (
            <span className="pj-pinned-by">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3z" />
              </svg>
              Pinned{message.pinned_by_name ? ` by ${message.pinned_by_name}` : ""}
            </span>
          )}
        </div>
        {message.deleted_at ? (
          <p className="pj-deleted">This message was deleted.</p>
        ) : editing ? (
          <Composer
            projectId={projectId}
            parentId={message.parent_id}
            team={team}
            editing={message}
            onDone={() => setEditing(false)}
            small
          />
        ) : (
          <p className="pj-text">
            <MentionText text={message.body} mentions={message.mentions} team={team} />
          </p>
        )}
        {(mine || pinnable) && !message.deleted_at && !editing && (
          <div className="pj-acts">
            {confirming ? (
              <>
                <span>Delete this message?</span>
                <button type="button" className="linkbtn danger" disabled={remove.isPending} onClick={() => remove.mutate(message.id)}>
                  Delete
                </button>
                <button type="button" className="linkbtn" onClick={() => setConfirming(false)}>
                  Cancel
                </button>
              </>
            ) : (
              <>
                {pinnable && (
                  <button
                    type="button"
                    className="linkbtn"
                    disabled={pin.isPending}
                    onClick={() => pin.mutate({ id: message.id, pinned: !message.pinned_at })}
                  >
                    {message.pinned_at ? "Unpin" : "Pin"}
                  </button>
                )}
                {mine && (
                  <>
                    <button type="button" className="linkbtn" onClick={() => setEditing(true)}>
                      Edit
                    </button>
                    <button type="button" className="linkbtn" onClick={() => setConfirming(true)}>
                      Delete
                    </button>
                  </>
                )}
              </>
            )}
            {pin.isError && <span className="pj-err">{errorMessage(pin.error, "Couldn't pin it")}</span>}
            {remove.isError && <span className="pj-err">{errorMessage(remove.error, "Couldn't delete it")}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

// Writing a thread, a reply, or an edit, with @mentions (components/ui/mentions).
function Composer({
  projectId,
  parentId,
  team,
  placeholder,
  small,
  editing,
  onDone,
}: {
  projectId: string;
  parentId: string | null;
  team: TeamMember[];
  placeholder?: string;
  small?: boolean;
  editing?: DiscussionMessage;
  onDone?: () => void;
}) {
  const { post, edit } = useDiscussionActions(projectId);
  const { text, box, matches, onChange, pick, mentionsIn, reset, closePicker } = useMentions(
    team,
    editing?.body ?? "",
    editing?.mentions ?? [],
  );
  const action = editing ? edit : post;

  function submit() {
    const body = text.trim();
    if (!body) return;
    const mentions = mentionsIn(body);
    const done = () => {
      reset();
      onDone?.();
    };
    if (editing) edit.mutate({ id: editing.id, body, mentions }, { onSuccess: done });
    else post.mutate({ body, parentId, mentions }, { onSuccess: done });
  }

  return (
    <div className={`pj-comp${small ? " small" : ""}`}>
      <textarea
        ref={box}
        className="bin"
        rows={small ? 2 : 3}
        value={text}
        placeholder={placeholder}
        aria-label={editing ? "Edit message" : parentId ? "Reply" : "New message"}
        onChange={(e) => onChange(e.target.value, e.target.selectionStart)}
        onKeyDown={(e) => {
          if (e.key === "Escape") closePicker();
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
        }}
      />
      <MentionPicker matches={matches} onPick={pick} />
      <div className="pj-comp-f">
        {action.isError && <span className="pj-err">{errorMessage(action.error, "Couldn't save it")}</span>}
        {editing && (
          <button type="button" className="btn sm" onClick={onDone}>
            Cancel
          </button>
        )}
        <button type="button" className="btn sm primary" disabled={!text.trim() || action.isPending} onClick={submit}>
          {editing ? "Save" : parentId ? "Reply" : "Post"}
        </button>
      </div>
    </div>
  );
}
