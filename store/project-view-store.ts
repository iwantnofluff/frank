import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

// Which saved view each project's table has open (direct instruction: back
// from a post, the table is on the view it was on, not Main Table). Kept
// for this browser tab only, like the page's own history; null is Main
// Table. And whether it's on Table, Calendar or Board (direct instruction,
// 12 Dec 2026: back from a post opened on the Board, still the Board).
// Timeline is a Project's only (direct instruction, 2 Jan 2027).
export type ProjectMode = "table" | "calendar" | "board" | "timeline";
interface ProjectViewState {
  byProject: Record<string, string | null>;
  remember: (projectId: string, viewId: string | null) => void;
  modes: Record<string, ProjectMode>;
  rememberMode: (projectId: string, mode: ProjectMode) => void;
}

export const useProjectViewStore = create<ProjectViewState>()(
  persist(
    (set) => ({
      byProject: {},
      remember: (projectId, viewId) => set((s) => ({ byProject: { ...s.byProject, [projectId]: viewId } })),
      modes: {},
      rememberMode: (projectId, mode) => set((s) => ({ modes: { ...s.modes, [projectId]: mode } })),
    }),
    { name: "frank-project-view", storage: createJSONStorage(() => sessionStorage) },
  ),
);
