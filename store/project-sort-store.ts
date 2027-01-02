import { create } from "zustand";
import { persist } from "zustand/middleware";
import { LIST_SORT, listSortOf, type ListSort } from "@/lib/list-sort";

// How a client's projects, and Clients, are ordered (direct instruction; the
// same on both, 7 Dec 2026), each remembered in this browser like the review
// link's guest name (guest-identity-store).
interface ListSortState {
  sort: ListSort;
  setSort: (sort: ListSort) => void;
}

const listSortStore = (name: string) =>
  create<ListSortState>()(
    persist(
      (set) => ({
        sort: LIST_SORT,
        setSort: (sort) => set({ sort }),
      }),
      {
        name,
        version: 2,
        // Version 1 kept the order alone, without its way round.
        migrate: (state) => ({ sort: listSortOf((state as { sort?: unknown } | null)?.sort) }) as ListSortState,
      },
    ),
  );

export const useProjectSortStore = listSortStore("frank-project-sort");
export const useClientSortStore = listSortStore("frank-client-sort");
