"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useAddCollection, useCollectionRights, useCollections, useCollectionsOverview, useDeleteCollection, useRenameCollection, type ListedCollection } from "@/hooks/use-collections";
import { useViewportFit } from "@/hooks/use-viewport-fit";
import { COLLECTION_MAX, collectionMatches, tidyCollectionName, type Collection } from "@/lib/collections";
import { errorMessage } from "@/lib/errors";

export function CollectionPill({ name }: { name: string }) {
  return (
    <span className="colnchip" title={name}>
      {name}
    </span>
  );
}

// A post's collection (phase262, decided directly, 2 Jan 2027): the button,
// opening the client's collections with a search that also adds one, so the
// one there already is seen before another is made. In the post's window, the
// tables' Collection column, and the bar for ticked posts. Owners and Admins
// rename and delete from the same list, and whoever made one deletes it, a
// delete asked about first.
// Drawn on the page itself, as the Team's list is, so a window's or table's
// scrolling box can't clip it.
export function CollectionPicker({
  id,
  clientId,
  value,
  onChange,
  onDeleted,
  className,
  label,
  disabled = false,
  clearable = !!value,
  children,
}: {
  id?: string;
  clientId: string | null | undefined;
  value: Collection | null;
  onChange: (next: Collection | null) => void;
  // The one shown here was deleted.
  onDeleted?: () => void;
  className: string; // the button's
  label?: string; // said for the button, where nothing beside it does
  disabled?: boolean;
  // Offers No Collection; the ticked posts' always does.
  clearable?: boolean;
  children: React.ReactNode; // the button's words
}) {
  const { data: collections, isPending } = useCollections(clientId);
  const { canRename, canDelete } = useCollectionRights();
  const add = useAddCollection(clientId);
  const rename = useRenameCollection();
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [renaming, setRenaming] = useState<Collection | null>(null);
  const [deleting, setDeleting] = useState<Collection | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const open = !!anchor;
  useViewportFit(pop, anchor, { side: "below", gap: 4, align: "start" });

  const { matches, add: toAdd } = collectionMatches(collections ?? [], query);
  // One to a row, in order, for the arrow keys.
  const rows: { key: string; collection: ListedCollection | null; adds?: string }[] = [
    ...matches.map((c) => ({ key: c.id, collection: c })),
    ...(toAdd && collections ? [{ key: "add", collection: null, adds: toAdd }] : []),
    ...(clearable && !query.trim() ? [{ key: "none", collection: null }] : []),
  ];

  const close = (focusBack = true) => {
    setAnchor(null);
    setQuery("");
    setActive(0);
    setRenaming(null);
    add.reset();
    rename.reset();
    if (focusBack) button.current?.focus();
  };
  const pick = (c: Collection | null) => {
    if (c?.id !== value?.id || clearable) onChange(c);
    close();
  };
  const choose = async (row: (typeof rows)[number]) => {
    if (!row.adds) return pick(row.collection);
    if (add.isPending) return;
    try {
      pick(await add.mutateAsync(row.adds));
    } catch {
      // Shown in the list (add.error).
    }
  };
  const saveName = async () => {
    if (!renaming || !tidyCollectionName(renaming.name) || rename.isPending) return;
    try {
      await rename.mutateAsync(renaming);
      setRenaming(null);
    } catch {
      // Shown in the list (rename.error).
    }
  };

  // Closed by a click elsewhere; kept on its button as the page scrolls.
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!pop.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) close(false);
    };
    const moved = (e: Event) => {
      if (!pop.current?.contains(e.target as Node) && button.current) setAnchor(button.current.getBoundingClientRect());
    };
    document.addEventListener("mousedown", away);
    window.addEventListener("scroll", moved, true);
    return () => {
      document.removeEventListener("mousedown", away);
      window.removeEventListener("scroll", moved, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    pop.current?.querySelector(".colnrow.on")?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      // This list only (or the name being changed), not the window it's in.
      e.preventDefault();
      e.stopPropagation();
      if (renaming) setRenaming(null);
      else close();
    } else if (renaming) {
      if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
        e.preventDefault();
        void saveName();
      }
    } else if ((e.target as HTMLElement).tagName !== "INPUT") {
      return;
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (rows.length) setActive((a) => (a + (e.key === "ArrowDown" ? 1 : rows.length - 1)) % rows.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (rows[active]) void choose(rows[active]);
    }
  };

  return (
    // Its clicks are its own, not the row's or window's behind it.
    <span className="colnpick" onClick={(e) => e.stopPropagation()}>
      <button
        ref={button}
        id={id}
        type="button"
        className={className}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled || !clientId}
        onClick={(e) => {
          if (open) return close();
          // At the one it's on, in view.
          setActive(Math.max(0, (collections ?? []).findIndex((c) => c.id === value?.id)));
          setAnchor(e.currentTarget.getBoundingClientRect());
        }}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div ref={pop} className="teampop colnpop" role="dialog" aria-label="Collections" onKeyDown={onKey}>
            <input
              autoFocus
              className="teampop-search"
              type="text"
              maxLength={COLLECTION_MAX}
              placeholder="Search or add a collection"
              aria-label="Search or add a collection"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
            />
            <div className="teampop-list">
              {rows.map((row, i) =>
                row.collection && renaming?.id === row.collection.id ? (
                  <div key={row.key} className="colnrow edit">
                    <input
                      autoFocus
                      type="text"
                      maxLength={COLLECTION_MAX}
                      aria-label="Collection name"
                      value={renaming.name}
                      onChange={(e) => setRenaming({ ...renaming, name: e.target.value })}
                    />
                    <button type="button" className="btn primary sm" disabled={rename.isPending || !tidyCollectionName(renaming.name)} onClick={saveName}>
                      {rename.isPending ? "Saving…" : "Save"}
                    </button>
                  </div>
                ) : (
                  <div key={row.key} className={`colnrow${i === active ? " on" : ""}`} onMouseEnter={() => setActive(i)}>
                    <button
                      type="button"
                      className={`colnrow-b${row.collection ? "" : " quiet"}`}
                      aria-current={!!value && row.collection?.id === value.id}
                      disabled={add.isPending}
                      onClick={() => choose(row)}
                    >
                      <span>{row.collection?.name ?? (row.adds ? `Add “${row.adds}”` : "No Collection")}</span>
                      {value && row.collection?.id === value.id && (
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M20 6L9 17l-5-5" />
                        </svg>
                      )}
                    </button>
                    {row.collection && (
                      <>
                        {canRename && <button type="button" className="colnact" aria-label={`Rename ${row.collection.name}`} title="Rename" onClick={() => setRenaming(row.collection)}>
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 20h9M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
                          </svg>
                        </button>}
                        {canDelete(row.collection) && <button
                          type="button"
                          className="colnact"
                          aria-label={`Delete ${row.collection.name}`}
                          title="Delete"
                          onClick={() => {
                            setDeleting(row.collection);
                            close(false);
                          }}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6" />
                          </svg>
                        </button>}
                      </>
                    )}
                  </div>
                ),
              )}
              {!rows.length && <div className="teampop-none">{isPending ? "Loading…" : "None yet: type a name to add one"}</div>}
              {(add.error ?? rename.error) && (
                <p className="autherr">{errorMessage(add.error ?? rename.error, add.error ? "Couldn't add the collection" : "Couldn't rename the collection")}</p>
              )}
            </div>
          </div>,
          document.body,
        )}
      {deleting && <DeleteCollection collection={deleting} clientId={clientId} onDeleted={() => value?.id === deleting.id && onDeleted?.()} onClose={() => setDeleting(null)} />}
    </span>
  );
}

// Asked first, every time (decided directly, 2 Jan 2027).
export function DeleteCollection({
  collection,
  clientId,
  onDeleted,
  onClose,
}: {
  collection: Collection;
  clientId: string | null | undefined;
  onDeleted: () => void;
  onClose: () => void;
}) {
  const remove = useDeleteCollection();
  const { data: all } = useCollectionsOverview(clientId);
  const posts = all?.find((c) => c.id === collection.id)?.posts;
  const on = posts === undefined ? "any posts it's on" : posts === 0 ? null : posts === 1 ? "the 1 post it's on" : `the ${posts} posts it's on`;
  return (
    <ConfirmDialog
      title="Delete Collection?"
      message={
        on
          ? `“${collection.name}” goes from this client's collections for everyone, and comes off ${on}. ${posts === 1 ? "The post itself stays" : "The posts themselves stay"}. This can't be undone.`
          : `“${collection.name}” goes from this client's collections for everyone. It isn't on any posts. This can't be undone.`
      }
      confirmLabel="Delete"
      pendingLabel="Deleting…"
      isPending={remove.isPending}
      error={remove.error}
      errorFallback="Couldn't delete the collection"
      onConfirm={async () => {
        try {
          await remove.mutateAsync(collection.id);
          onDeleted();
          onClose();
        } catch {
          // Shown in the window (remove.error).
        }
      }}
      onClose={onClose}
    />
  );
}
