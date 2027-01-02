"use client";

import { useState } from "react";
import { InfoTip } from "@/components/ui/InfoTip";
import { SortHead, inOrder, type ColumnSort } from "@/components/ui/SortHead";
import { useAddCollection, useCollectionsOverview, useRenameCollection, type CollectionRow } from "@/hooks/use-collections";
import { COLLECTION_MAX, collectionMatches, tidyCollectionName } from "@/lib/collections";
import { shortDay } from "@/lib/short-date";
import { errorMessage } from "@/lib/errors";
import { DeleteCollection } from "./CollectionPicker";

type Key = "name" | "created" | "posts" | "used";

// Project Settings → Collections (direct instruction, 2 Jan 2027): the
// client's, the same list on each of its projects, latest used first. Anyone
// on the team adds one; Owners and Admins rename and delete, and whoever made
// one deletes it.
export function ProjectCollections({ clientId, clientName }: { clientId: string; clientName: string }) {
  const { data, error, isPending } = useCollectionsOverview(clientId);
  const add = useAddCollection(clientId);
  const rename = useRenameCollection();
  const [sort, setSort] = useState<ColumnSort<Key>>({ key: "used", dir: "desc" });
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<CollectionRow | null>(null);
  const rows = inOrder(data ?? [], sort, (c, key) => ({ name: c.name, created: c.created_at, posts: c.posts, used: c.last_used_at })[key]);
  const taken = !!tidyCollectionName(name) && !collectionMatches(data ?? [], name).add;
  const head = (k: Key, label: string, first?: "asc" | "desc") => (
    <span role="columnheader">
      <SortHead k={k} label={label} sort={sort} onSort={setSort} first={first} />
    </span>
  );

  async function addIt() {
    if (!tidyCollectionName(name) || taken || add.isPending) return;
    try {
      await add.mutateAsync(name);
      setName("");
    } catch {
      // Shown below (add.error).
    }
  }
  async function saveName() {
    if (!renaming || !tidyCollectionName(renaming.name) || rename.isPending) return;
    try {
      await rename.mutateAsync(renaming);
      setRenaming(null);
    } catch {
      // Shown below (rename.error).
    }
  }

  return (
    <>
      <div className="msection-h">Collections</div>
      <p className="msection-d">
        Posts that go together, on all {clientName}&rsquo;s projects
        <InfoTip about="collections">
          <p>A post&rsquo;s Collection is on its Brief, and in the table&rsquo;s Collection column and Filters.</p>
          <p>Anyone on your team can add one. Owners and Admins rename and delete them; whoever made one can delete it too.</p>
          <p>One not used for over a month is asked about: delete it, or keep it.</p>
        </InfoTip>
      </p>
      {error && <p className="autherr">{errorMessage(error, "Couldn't load the collections")}</p>}
      {isPending && <p className="msection-d">Frank is working…</p>}
      {data && data.length === 0 && <p className="msection-empty">No collections yet.</p>}
      {rows.length > 0 && (
        <div className="proftable colntable" role="table" aria-label="Collections">
          <div className="pt-row pt-head" role="row">
            {head("name", "Name")}
            {head("created", "Created", "desc")}
            {head("posts", "Posts", "desc")}
            {head("used", "Last Used", "desc")}
            <span role="columnheader" aria-label="Rename or delete" />
          </div>
          {rows.map((c) => (
            <div className="pt-row" role="row" key={c.id}>
              {renaming?.id === c.id ? (
                <span role="cell" className="colnrow edit">
                  <input
                    autoFocus
                    type="text"
                    maxLength={COLLECTION_MAX}
                    aria-label="Collection name"
                    value={renaming.name}
                    onChange={(e) => setRenaming({ ...renaming, name: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void saveName();
                      if (e.key === "Escape") {
                        // The name only, not the window.
                        e.nativeEvent.stopImmediatePropagation();
                        setRenaming(null);
                      }
                    }}
                  />
                  <button type="button" className="btn primary sm" disabled={rename.isPending || !tidyCollectionName(renaming.name)} onClick={saveName}>
                    {rename.isPending ? "Saving…" : "Save"}
                  </button>
                </span>
              ) : (
                <span role="cell" className="colnname">
                  {c.name}
                </span>
              )}
              <span role="cell">
                {shortDay(c.created_at)}
                {c.created_by_name && <small>{c.created_by_name}</small>}
              </span>
              <span role="cell">{c.posts}</span>
              <span role="cell">{c.last_used_at ? shortDay(c.last_used_at) : "Not yet"}</span>
              <span role="cell" className="colnacts">
                {c.can_rename && (
                  <button type="button" className="colnact" aria-label={`Rename ${c.name}`} title="Rename" onClick={() => setRenaming({ id: c.id, name: c.name })}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 20h9M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
                    </svg>
                  </button>
                )}
                {c.can_delete && (
                  <button type="button" className="colnact" aria-label={`Delete ${c.name}`} title="Delete" onClick={() => setDeleting(c)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6" />
                    </svg>
                  </button>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
      {rename.error && <p className="autherr">{errorMessage(rename.error, "Couldn't rename the collection")}</p>}
      <div className="colnadd">
        <input
          type="text"
          className="bin"
          maxLength={COLLECTION_MAX}
          placeholder="New collection"
          aria-label="New collection"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void addIt()}
        />
        <button type="button" className="btn" disabled={!tidyCollectionName(name) || taken || add.isPending} onClick={addIt}>
          {add.isPending ? "Adding…" : "Add"}
        </button>
      </div>
      {taken && <p className="msection-d">{clientName} has that one already.</p>}
      {add.error && <p className="autherr">{errorMessage(add.error, "Couldn't add the collection")}</p>}
      {deleting && <DeleteCollection collection={deleting} clientId={clientId} onDeleted={() => {}} onClose={() => setDeleting(null)} />}
    </>
  );
}
