import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (v: boolean) => void;
  density: "compact" | "comfortable" | "spacious";
  setDensity: (v: "compact" | "comfortable" | "spacious") => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
      density: "comfortable",
      setDensity: (v) => set({ density: v }),
    }),
    {
      name: "metaomix.ui",
    }
  )
);
