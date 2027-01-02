"use client";

import { useEffect, useState } from "react";
import { DeleteCollection } from "@/components/project/CollectionPicker";
import { Modal } from "@/components/ui/Modal";
import { useIsStaff } from "@/hooks/use-is-staff";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useKeepCollections, useUnusedCollections, type UnusedCollection } from "@/hooks/use-collections";
import { shortDay } from "@/lib/short-date";
import { errorMessage } from "@/lib/errors";

const LATER_KEY = "frank.collectionsAskedOn";
// Long enough for the page, and anything else with something to say, first.
const WAIT_MS = 4000;

// Collections nobody's used for over a month (direct instruction, 2 Jan
// 2027): whoever made one, and the Owners and Admins, are asked to delete it
// or keep it, which asks again in another month. Later asks tomorrow. Never
// over another window.
export function UnusedCollections() {
  const { isStaff, isPending } = useIsStaff();
  const { data: user } = useCurrentUser();
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const { data } = useUnusedCollections(ready && isStaff && !isPending);
  const keep = useKeepCollections();
  const [deleting, setDeleting] = useState<UnusedCollection | null>(null);
  const key = `${LATER_KEY}.${user?.id ?? ""}`;

  useEffect(() => {
    if (!user?.id) return;
    const t = setTimeout(() => {
      let asked: string | null = null;
      try {
        asked = window.localStorage.getItem(key);
      } catch {
        // No storage: asked on each visit.
      }
      if (asked !== new Date().toDateString()) setReady(true);
    }, WAIT_MS);
    return () => clearTimeout(t);
  }, [user?.id, key]);

  const some = !!data?.length;
  useEffect(() => {
    if (!ready || !some || open) return;
    // Opened once nothing else is.
    const clear = () => !document.querySelector(".scrim:not(.closing), .teampop, .colpop") && !document.activeElement?.matches("input, textarea, select, [contenteditable=true]");
    const t = setInterval(() => clear() && setOpen(true), 500);
    return () => clearInterval(t);
  }, [ready, some, open]);

  if (!open || !data?.length) return null;
  const later = () => {
    try {
      window.localStorage.setItem(key, new Date().toDateString());
    } catch {
      // No storage: put away for this visit only.
    }
    setReady(false);
    setOpen(false);
  };
  const one = data.length === 1;

  return (
    <>
      <Modal
        hideCloseButton
        title={one ? "Still Need This Collection?" : "Still Need These Collections?"}
        size="sm"
        onClose={later}
        footer={
          <>
            <button type="button" className="btn" onClick={later}>
              Later
            </button>
            <span className="grow" />
            {!one && (
              <button type="button" className="btn primary" disabled={keep.isPending} onClick={() => keep.mutate(data.map((c) => c.id))}>
                Keep All
              </button>
            )}
          </>
        }
      >
        <p className="sub" style={{ marginTop: 0 }}>
          {one ? "It hasn’t" : "They haven’t"} been used for over a month. Deleting one takes it off its posts, which stay. Keep asks again in a month.
        </p>
        <ul className="colnunused">
          {data.map((c) => (
            <li key={c.id}>
              <span>
                <b>{c.name}</b>
                <small>
                  {c.client_name} · {c.last_used_at ? `${c.posts === 1 ? "1 post" : `${c.posts} posts`} · Last used ${shortDay(c.last_used_at)}` : "Never used"}
                </small>
              </span>
              <button type="button" className="btn sm" aria-label={`Keep ${c.name}`} disabled={keep.isPending} onClick={() => keep.mutate([c.id])}>
                Keep
              </button>
              <button type="button" className="btn sm danger" aria-label={`Delete ${c.name}`} onClick={() => setDeleting(c)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
        {keep.error && <p className="autherr">{errorMessage(keep.error, "Couldn't keep it")}</p>}
      </Modal>
      {deleting && <DeleteCollection collection={deleting} clientId={deleting.client_id} onDeleted={() => {}} onClose={() => setDeleting(null)} />}
    </>
  );
}
