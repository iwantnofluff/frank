"use client";

import { TickFilterMenu } from "./TickFilterMenu";
import { useCollections } from "@/hooks/use-collections";
import { collectionOptions, type Collection } from "@/lib/collections";

// Collection in a project's Filters (phase262, decided directly, 2 Jan 2027),
// on the tables and the phone: the collections its posts have, any number at
// once, and No Collection, the latest used first, with a search (direct
// instruction: there will be a lot). Not there until one of its posts has one.
export function CollectionFilter({
  posts,
  clientId,
  value,
  onChange,
}: {
  posts: { collection?: Collection | null }[];
  clientId: string | null | undefined;
  value: string[] | null;
  onChange: (next: string[] | null) => void;
}) {
  const { data: known } = useCollections(clientId);
  const options = collectionOptions(posts, known, value);
  if (!options.length) return null;
  return (
    <div className="filters-row">
      <span className="filters-k">Collection</span>
      {/* Kept in one order whatever their names, so a renamed one isn't a
          change to a saved view. */}
      <TickFilterMenu name="Collection" search options={options} value={value} onChange={(next) => onChange(next && [...next].sort())} />
    </div>
  );
}
