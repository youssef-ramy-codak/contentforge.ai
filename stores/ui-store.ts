import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AppLanguage, ThemePreference } from "@/lib/constants";

type UiState = {
  language: AppLanguage;
  theme: ThemePreference;
  setLanguage: (language: AppLanguage) => void;
  setTheme: (theme: ThemePreference) => void;
};

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      language: "ar",
      theme: "system",
      setLanguage: (language) => set({ language }),
      setTheme: (theme) => set({ theme }),
    }),
    { name: "contentforge-ui" },
  ),
);
