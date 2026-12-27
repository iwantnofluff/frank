import { create } from "zustand";
import { persist } from "zustand/middleware";

// Whose posts Home shows, remembered in this browser. null until picked:
// yours if you're on any, else everyone's.
export type HomeScope = "mine" | "all";

export const useHomeStore = create<{ scope: HomeScope | null; setScope: (scope: HomeScope) => void }>()(
  persist((set) => ({ scope: null, setScope: (scope) => set({ scope }) }), { name: "frank-home-scope" }),
);
