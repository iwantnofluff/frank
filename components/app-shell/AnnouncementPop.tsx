"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useMarkNotificationsRead, useNotifications, type NotificationRow } from "@/hooks/use-notifications";

type Announcement = NonNullable<NotificationRow["announcement"]>;

// An Owner's announcement, in a window (phase218, decided directly 13 Dec
// 2026): its title, its message as written, who sent it and when.
export function AnnouncementWindow({
  announcement,
  onClose,
  counter,
  closeLabel = "Got It",
}: {
  announcement: Announcement;
  onClose: () => void;
  // "1 of 3", when several are waiting.
  counter?: string;
  closeLabel?: string;
}) {
  return (
    <Modal
      title={announcement.title}
      onClose={onClose}
      size="sm"
      hideCloseButton
      footer={
        <div className="announce-foot">
          {counter && <span className="sub">{counter}</span>}
          <button type="button" className="btn primary" onClick={onClose}>
            {closeLabel}
          </button>
        </div>
      }
    >
      <div className="announce-pop">
        <p className="announce-msg">{announcement.body}</p>
        <p className="announce-from">
          From {announcement.who},{" "}
          {new Date(announcement.created_at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
        </p>
      </div>
    </Modal>
  );
}

// Each announcement not yet read pops up, oldest first, one at a time: the
// moment it's sent if Frank is open (the bell's live connection, in
// MentionPop), else the next time it is. Closing it, however, marks it
// read, so it doesn't come back on another page or device; the bell keeps
// it.
export function AnnouncementPop() {
  const { data: user } = useCurrentUser();
  const { data } = useNotifications(!!user?.id);
  const markRead = useMarkNotificationsRead();
  // Closed here, while the mark is on its way.
  const [closed, setClosed] = useState<string[]>([]);
  const waiting = (data ?? [])
    .filter((n) => n.kind === "announcement" && n.announcement && !n.read_at && !closed.includes(n.id))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const n = waiting[0];
  if (!n?.announcement) return null;
  return (
    <AnnouncementWindow
      key={n.id}
      announcement={n.announcement}
      counter={waiting.length > 1 ? `1 of ${waiting.length}` : undefined}
      closeLabel={waiting.length > 1 ? "Next" : "Got It"}
      onClose={() => {
        setClosed((c) => [...c, n.id]);
        markRead.mutate([n.id]);
      }}
    />
  );
}
