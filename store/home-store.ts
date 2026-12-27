import { create } from "zustand";
import { persist } from "zustand/middleware";
import { FEEDBACK_SORT, type FeedbackSort } from "@/lib/home";

// Whose posts Home shows, remembered in this browser. null until picked:
// yours if you're on any, else everyone's.
export type HomeScope = "mine" | "all";

export const useHomeStore = create<{
  scope: HomeScope | null;
  setScope: (scope: HomeScope) => void;
  // How Client Feedback is ordered.
  feedbackOrder: FeedbackSort;
  setFeedbackOrder: (feedbackOrder: FeedbackSort) => void;
}>()(
  persist(
    (set) => ({
      scope: null,
      setScope: (scope) => set({ scope }),
      feedbackOrder: FEEDBACK_SORT,
      setFeedbackOrder: (feedbackOrder) => set({ feedbackOrder }),
    }),
    { name: "frank-home-scope" },
  ),
);
