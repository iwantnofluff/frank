"use client";

import { useState } from "react";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyMembership } from "@/hooks/use-my-membership";
import { useAnnouncements, useSendAnnouncement } from "@/hooks/use-announcements";
import { SettingsHead } from "@/components/settings/SettingsHead";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { isOwnerOrAbove } from "@/lib/roles";
import { errorMessage } from "@/lib/errors";

const AUDIENCES = [
  { value: "team", label: "Your team" },
  { value: "everyone", label: "Your team and every client's people" },
] as const;

// Settings → General → Announcements (phase218, decided directly 13 Dec
// 2026): an Owner writes to the workspace, to the team alone or to everyone,
// picked each time. Each person it's for gets it as a pop-up, and in their
// bell; nothing is emailed. Only Owners (the Primary Owner included), which
// the database holds to as well. Sent is sent: no editing or taking back.
export default function AnnouncementsPage() {
  const { data: agency } = useMyAgency();
  const { data: me } = useMyMembership(agency?.agencyId);
  const isOwner = me?.client_id === null && isOwnerOrAbove(me?.role);
  const { data: sent, isLoading, error } = useAnnouncements(isOwner ? agency?.agencyId : undefined);
  const send = useSendAnnouncement(agency?.agencyId);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<"team" | "everyone">("team");
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const to = AUDIENCES.find((a) => a.value === audience)!.label.toLowerCase();

  return (
    <>
      <SettingsHead
        title="Announcements"
        description="Tell your workspace something. Each person it's for sees it as a pop-up the moment it's sent, or the next time they open Frank, and it stays in their notifications."
      />
      {me && !isOwner && <p className="sub">Only Owners can send announcements.</p>}

      {isOwner && (
        <form
          className="panel announce-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || !body.trim()) {
              setProblem("Give it a title and a message.");
              return;
            }
            setProblem(null);
            setDone(false);
            setConfirming(true);
          }}
        >
          <div className="field">
            <label htmlFor="anTitle">Title</label>
            <input id="anTitle" className="bin one" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="anBody">Message</label>
            <textarea id="anBody" className="bin" rows={5} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="anTo">Send To</label>
            <select id="anTo" className="bin one" value={audience} onChange={(e) => setAudience(e.target.value as "team" | "everyone")}>
              {AUDIENCES.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>
          {problem && <p className="autherr">{problem}</p>}
          {done && (
            <p className="bsaved" role="status">
              Sent.
            </p>
          )}
          <div className="confirm-acts">
            <button type="submit" className="btn primary" disabled={send.isPending}>
              Send Announcement
            </button>
          </div>
        </form>
      )}

      {isOwner && (
        <section className="panel" aria-label="Sent announcements">
          <div className="panel-h">
            <b>Sent</b>
          </div>
          {isLoading && <p className="sub announce-none">Frank is working…</p>}
          {error && <p className="autherr announce-none">{errorMessage(error, "Couldn't load the announcements")}</p>}
          {sent && sent.length === 0 && <p className="sub announce-none">Nothing sent yet.</p>}
          {sent?.map((a) => (
            <div className="srow announce-row" key={a.id}>
              <span className="sl">
                <b>{a.title}</b>
                <span className="announce-body">{a.body}</span>
              </span>
              <span className="srow-note">
                To {a.audience === "team" ? "your team" : "everyone"}
                <br />
                {a.who},{" "}
                {new Date(a.created_at).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}
              </span>
            </div>
          ))}
        </section>
      )}

      {confirming && (
        <ConfirmDialog
          title="Send This Announcement?"
          // Follows the reader's name (ConfirmDialog): "Raj, this goes to…".
          message={`this goes to ${to} now, as a pop-up and in their notifications: "${title.trim()}". It can't be changed or taken back once sent.`}
          confirmLabel="Send"
          pendingLabel="Sending…"
          tone="primary"
          isPending={send.isPending}
          error={send.error}
          errorFallback="Couldn't send it"
          onConfirm={() =>
            send.mutate(
              { title, body, audience },
              {
                onSuccess: () => {
                  setConfirming(false);
                  setTitle("");
                  setBody("");
                  setDone(true);
                },
              },
            )
          }
          onClose={() => {
            send.reset();
            setConfirming(false);
          }}
        />
      )}
    </>
  );
}
