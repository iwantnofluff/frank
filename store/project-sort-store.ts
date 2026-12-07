import { create } from "zustand";
import { persist } from "zustand/middleware";

// How a client's projects, and Clients, are ordered (direct instruction; the
// same three on both, 7 Dec 2026, Deadline gone), each remembered in this
// browser like the review link's guest name (guest-identity-store).
export type ListSort = "latest" | "name" | "added";

export const LIST_SORTS: { id: ListSort; label: string }[] = [
  { id: "latest", label: "Latest activity" },
  { id: "name", label: "A–Z" },
  { id: "added", label: "Recently added" },
];

interface ListSortState {
  sort: ListSort;
  setSort: (sort: ListSort) => void;
}

const listSortStore = (name: string) =>
  create<ListSortState>()(
    persist(
      (set) => ({
        sort: "latest",
        setSort: (sort) => set({ sort }),
      }),
      {
        name,
        version: 1,
        // Deadline, no longer offered, falls back to Latest activity.
        migrate: (state) => {
          const sort = (state as { sort?: string } | null)?.sort;
          return { sort: LIST_SORTS.some((o) => o.id === sort) ? sort : "latest" } as ListSortState;
        },
      },
    ),
  );

export const useProjectSortStore = listSortStore("frank-project-sort");
export const useClientSortStore = listSortStore("frank-client-sort");
