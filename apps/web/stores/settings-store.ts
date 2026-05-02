import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SettingsState {
  preferredProvider: string;
  setPreferredProvider: (v: string) => void;
  preferredEmbedProvider: string;
  setPreferredEmbedProvider: (v: string) => void;
  defaultLocale: "en" | "pt-BR";
  setDefaultLocale: (v: "en" | "pt-BR") => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      preferredProvider: "ollama",
      setPreferredProvider: (v) => set({ preferredProvider: v }),
      preferredEmbedProvider: "local",
      setPreferredEmbedProvider: (v) => set({ preferredEmbedProvider: v }),
      defaultLocale: "en",
      setDefaultLocale: (v) => set({ defaultLocale: v }),
    }),
    {
      name: "metaomix.settings",
    }
  )
);
