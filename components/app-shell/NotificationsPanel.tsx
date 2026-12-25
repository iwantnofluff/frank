"use client";

import { useEffect, useRef, useState } from "react";
import { usePresence } from "@/hooks/use-presence";
import { usePhoneScreen } from "@/hooks/use-phone-screen";
import { useDeleteNotifications, useMarkNotificationsRead, type NotificationRow } from "@/hooks/use-notifications";
import { errorMessage } from "@/lib/errors";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import type { PreviewedPost } from "@/components/project/CreativePreviewPopover";
import { WhoFrom } from "@/components/ui/WhoFrom";
import { PersonAvatar } from "@/components/ui/PersonAvatar";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import { avatarColour } from "@/lib/avatar-colour";
import { initials } from "@/lib/initials";

function ago(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  return `${days} days ago`;
}

// Fetched when first hovered: the panel is on every page, and the preview
// brings every platform's post with it.
const loadPreview = () => import("@/components/project/CreativePreviewPopover").then((m) => m.CreativePreviewPopover);
const CreativePreviewPopover = dynamic(loadPreview, { ssr: false });

// Which client a notification is about, for the computer's filter.
function clientOf(n: NotificationRow): string {
  return n.creative?.project?.client?.name ?? n.mention?.project.client ?? "";
}

// Its picture (direct instruction, 24 Dec 2026): the photo of the client's
// person who commented or approved, else the client's logo, else none and
// the client's initials.
function pictureOf(n: NotificationRow): { id: string | null; logo: boolean } {
  const photo = n.kind === "client_comment" ? n.comment?.photo : n.kind === "client_approval" ? n.approver_photo : null;
  if (photo) return { id: photo, logo: false };
  const logo = n.creative?.project?.client?.logo_asset_id ?? n.mention?.project.clientLogo ?? null;
  return { id: logo, logo: !!logo };
}

type Tab = "all" | "mentions";

// Someone @mentioning you, in a post's comment or a project's Discussion.
const isMention = (n: NotificationRow) => n.kind === "comment_mention" || n.kind === "discussion_mention";

// The prototype's #notif: a panel under the bell, newest first, unread on
// a blue wash, with Mark All Read. Opening one marks it read and opens its
// window. Opens and closes with the menus' motion (hooks/use-presence.ts).
// All and Mentions (decided directly, 6 Dec 2026, in place of All,
// Unread, Read and Mentions, which mixed read or not with what kind): each
// counting what's unread, its list Unread then Read. Mark All Read on their
// row (under them on a phone); read ones selectable and deletable from
// Select on the Read heading. On a computer (decided directly, 5 Dec
// 2026) its title above, and after Mark All Read a filter by client; a
// phone has neither, its bar naming it. No settings (My Profile →
// Notifications).
export function NotificationsPanel({
  open,
  items,
  anchor,
  onClose,
  onOpenItem,
}: {
  open: boolean;
  items: NotificationRow[];
  anchor: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onOpenItem: (n: NotificationRow) => void;
  // New versions of Frank are no longer here (decided directly, 5 Dec 2026):
  // What's New, in your picture's menu (AccountMenu).
}) {
  const pop = usePresence(open);
  const { data: pictures } = useAvatarUrls(items.map((n) => pictureOf(n).id));
  const panel = useRef<HTMLDivElement>(null);
  const markRead = useMarkNotificationsRead();
  const remove = useDeleteNotifications();
  const unread = items.filter((n) => !n.read_at);
  const [tab, setTab] = useState<Tab>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Tick boxes on the read ones only once Select is pressed, so the list
  // stays plain (direct instruction: tick boxes were the Read tab's).
  const [selecting, setSelecting] = useState(false);
  const phone = usePhoneScreen();
  const [filterOpen, setFilterOpen] = useState(false);
  const [clients, setClients] = useState<Set<string>>(new Set());
  // A computer's only: a phone shows everything, as it has no filter.
  const filtering = !phone && clients.size > 0;
  const allClients = [...new Set(items.map(clientOf).filter(Boolean))].sort();
  const shown = filtering ? items.filter((n) => clients.has(clientOf(n))) : items;
  const toggle = (set: Set<string>, value: string) => {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    return next;
  };

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      // The phone's bar opens and closes it itself (PhoneTabBar).
      if ((t as Element).closest?.(".tabbar")) return;
      // A post's preview is the panel's, though drawn beside it.
      if ((t as Element).closest?.(".evpop")) return;
      if (!panel.current?.contains(t) && !anchor.current?.contains(t)) onClose();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector(".scrim:not(.closing)")) onClose();
    }
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, anchor]);

  const unreadItems = shown.filter((n) => !n.read_at);
  const readItems = shown.filter((n) => n.read_at);
  // Each pill counts what's unread in it.
  const counts = {
    all: unreadItems.length,
    mentions: unreadItems.filter(isMention).length,
  };
  // What the list shows: Mentions as All, just the mentions.
  const listUnread = tab === "mentions" ? unreadItems.filter(isMention) : unreadItems;
  const listRead = tab === "mentions" ? readItems.filter(isMention) : readItems;
  // Only what's selected and still in view counts.
  const chosen = listRead.filter((n) => selected.has(n.id)).map((n) => n.id);
  const allChosen = listRead.length > 0 && chosen.length === listRead.length;
  // Closing the panel ends selecting.
  if (!open && selecting) {
    setSelecting(false);
    setSelected(new Set());
  }
  // A post's preview on hover, as the table's (direct instruction, 25 Dec
  // 2026): beside the panel, held while the pointer is on it. A computer's
  // only: a phone has no hover.
  const [hover, setHover] = useState<{ post: PreviewedPost; projectId?: string; rect: DOMRect } | null>(null);
  const hoverTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  if (!open && hover) setHover(null);
  const cancelHide = () => {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
  };
  const scheduleHide = () => {
    cancelHide();
    hoverTimeout.current = setTimeout(() => setHover(null), 200);
  };
  const preview = (n: NotificationRow, target: HTMLElement) => {
    const post = n.creative;
    if (phone || !post) return;
    cancelHide();
    void loadPreview();
    const rect = target.getBoundingClientRect();
    hoverTimeout.current = setTimeout(() => setHover({ post, projectId: post.project?.id, rect }), 200);
  };
  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };
  const row = (n: NotificationRow) => {
    const post = n.creative;
    const client = post?.project?.client?.name ?? n.mention?.project.client ?? "";
    const picture = pictureOf(n);
    const button = (
      <button
        key={n.id}
        type="button"
        className={`nrow${n.read_at ? "" : " unread"}`}
        onMouseEnter={(e) => preview(n, e.currentTarget)}
        onMouseLeave={scheduleHide}
        onClick={() => {
          cancelHide();
          setHover(null);
          if (!n.read_at) markRead.mutate([n.id]);
          onOpenItem(n);
        }}
      >
        <PersonAvatar
          className="ni"
          style={{ background: avatarColour(client || "Frank") }}
          initials={initials(client, "F")}
          photoUrl={picture.id ? pictures?.[picture.id] : null}
          hasPhoto={!!picture.id}
          logo={picture.logo}
        />
        <span>
          <span className="nt">
            {n.kind === "announcement" ? (
              <>
                <WhoFrom name={n.announcement?.who ?? "An Owner"} from={n.announcement?.from ?? null} /> announced <b>{n.announcement?.title ?? "something"}</b>
                {n.announcement?.body && <span className="nq">{n.announcement.body}</span>}
              </>
            ) : n.kind === "discussion_mention" ? (
              <>
                <WhoFrom name={n.mention?.who ?? "Someone"} from={n.mention?.from ?? null} /> mentioned you in <b>{n.mention?.project.name ?? "a project"}</b>
                {client && n.mention?.from !== client ? ` · ${client}` : ""}
                {n.mention?.body && <span className="nq">“{n.mention.body}”</span>}
              </>
            ) : n.kind === "comment_mention" ? (
              <>
                <WhoFrom name={n.comment?.who ?? "Someone"} from={n.comment?.from ?? null} via={n.comment?.via} /> mentioned you on <b>{post?.name ?? "a post"}</b>
                {client && n.comment?.from !== client ? ` · ${client}` : ""}
                {n.comment?.body && <span className="nq">“{n.comment.body}”</span>}
              </>
            ) : n.kind === "client_comment" ? (
              <>
                <WhoFrom name={n.comment?.who ?? null} from={client || null} via={n.comment?.via} /> commented on <b>{post?.name ?? "a post"}</b>
                {n.comment?.body && <span className="nq">“{n.comment.body}”</span>}
              </>
            ) : n.kind === "client_approval" ? (
              <>
                <WhoFrom name={post?.approved_by_name ?? null} from={client || null} /> approved <b>{post?.name ?? "a post"}</b>
              </>
            ) : n.kind === "live_unapproved" ? (
              <>
                <b>{post?.name ?? "A post"}</b>
                {client ? ` · ${client}` : ""} went live on Instagram before it was approved.
              </>
            ) : (
              <>
                <b>{post?.name ?? "A post"}</b>
                {client ? ` · ${client}` : ""}. {post?.publish_on ? "Past its planned date" : post?.due_on ? "Past its due date" : "Approved a while ago"}, with
                no live date: remove its artwork?
              </>
            )}
          </span>
          <time dateTime={n.created_at}>{ago(n.created_at)}</time>
        </span>
      </button>
    );
    // Tick boxes only while selecting the read ones.
    if (!n.read_at || !selecting) return button;
    return (
      <div className="nrow-sel" key={n.id}>
        <input
          type="checkbox"
          aria-label={`Select ${post?.name ?? n.mention?.project.name ?? "this notification"}`}
          checked={selected.has(n.id)}
          onChange={() => setSelected((s) => toggle(s, n.id))}
        />
        {button}
      </div>
    );
  };

  if (!pop.shown) return null;

  return (
    <div className={`notif${pop.isOpen ? " is-open" : ""}`} ref={panel} role="dialog" aria-label="Notifications">
      {!phone && (
        <div className="notif-h">
          <b>Notifications</b>
        </div>
      )}
      {/* The pills and Mark All Read on one row (decided directly, 5 Dec
          2026), then on a computer the filter. */}
      <div className="notif-tabs">
        <div className="tray" role="group" aria-label="Show">
        {(["all", "mentions"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            aria-label={`${t === "all" ? "All" : "Mentions"}, ${counts[t]} unread`}
            onClick={() => {
              setTab(t);
              setSelected(new Set());
            }}
          >
            {t === "all" ? "All" : "Mentions"} ({counts[t]})
          </button>
        ))}
        </div>
        <div className="grow" />
        <button
          type="button"
          className="btn ghost sm"
          disabled={!unread.length || markRead.isPending}
          onClick={() => {
            if (unread.length) markRead.mutate(undefined);
          }}
        >
          Mark All Read
        </button>
        {!phone && (
          <button
            type="button"
            className={`notif-filter${filtering ? " on" : ""}`}
            aria-label="Filter by client"
            aria-expanded={filterOpen}
            title="Filter by client"
            onClick={() => setFilterOpen((o) => !o)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 5h16l-6 7.5V19l-4-2v-4.5L4 5z" />
            </svg>
          </button>
        )}
      </div>
      {!phone && filterOpen && (
        <div className="notif-filters">
          {allClients.length === 0 && <span className="notif-fnone">None</span>}
          {allClients.map((c) => (
            <label key={c} className="notif-fopt">
              <input type="checkbox" checked={clients.has(c)} onChange={() => setClients((s) => toggle(s, c))} />
              {c}
            </label>
          ))}
          {filtering && (
            <button type="button" className="linkbtn notif-fclear" onClick={() => setClients(new Set())}>
              Clear
            </button>
          )}
        </div>
      )}
      <div className="notif-b">
        {listUnread.length + listRead.length === 0 && (
          <p className="notif-empty">
            {filtering ? "Nothing matches the filter." : tab === "mentions" ? "No one has mentioned you." : "You're all caught up."}
          </p>
        )}
        {listUnread.length > 0 && <div className="notif-sec">Unread</div>}
        {/* Unread, then Read (direct instruction): a read one stays in
            the bell until the workspace's keep time passes (phase90). */}
        {listUnread.map(row)}
        {listRead.length > 0 && (
          <div className="notif-sec notif-readh">
            {selecting ? (
              <>
                <label className="notif-all">
                  <input
                    type="checkbox"
                    aria-label="Select all read"
                    checked={allChosen}
                    onChange={() => setSelected(allChosen ? new Set() : new Set(listRead.map((n) => n.id)))}
                  />
                  Read
                </label>
                <div className="grow" />
                {chosen.length > 0 && (
                  <button
                    type="button"
                    className="linkbtn danger"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(chosen, { onSuccess: () => setSelected(new Set()) })}
                  >
                    {remove.isPending ? "Deleting…" : `Delete (${chosen.length})`}
                  </button>
                )}
                <button type="button" className="linkbtn" onClick={stopSelecting}>
                  Done
                </button>
              </>
            ) : (
              <>
                Read
                <div className="grow" />
                <button type="button" className="linkbtn" onClick={() => setSelecting(true)}>
                  Select
                </button>
              </>
            )}
          </div>
        )}
        {/* Said plainly, not as the database put it ("permission denied for
            table notifications"); our own message when only some went. */}
        {remove.isError && (
          <p className="autherr notif-err">
            {remove.error instanceof Error && !("code" in remove.error)
              ? errorMessage(remove.error, "Couldn't delete them")
              : "Couldn\u2019t delete these. Please try again, or contact support if it keeps happening."}
          </p>
        )}
        {listRead.map(row)}
      </div>
      {/* On the body: fixed to the window, not to the panel, whose own
          motion would otherwise hold it. */}
      {hover &&
        createPortal(
          <CreativePreviewPopover
            key={hover.post.id}
            creative={hover.post}
            projectId={hover.projectId}
            anchorRect={hover.rect}
            onMouseEnter={cancelHide}
            onMouseLeave={scheduleHide}
          />,
          document.body,
        )}
    </div>
  );
}
