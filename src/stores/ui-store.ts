import { create } from "zustand";

export type QuickCreateTab = "task" | "project" | "habit" | "note";

interface UIState {
  commandPaletteOpen: boolean;
  quickCreateOpen: boolean;
  quickCreateTab: QuickCreateTab;
  mobileMoreOpen: boolean;
  dataVersion: number;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleCommandPalette: () => void;
  openQuickCreate: (tab?: QuickCreateTab) => void;
  setQuickCreateOpen: (open: boolean) => void;
  setQuickCreateTab: (tab: QuickCreateTab) => void;
  setMobileMoreOpen: (open: boolean) => void;
  bumpDataVersion: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  commandPaletteOpen: false,
  quickCreateOpen: false,
  quickCreateTab: "task",
  mobileMoreOpen: false,
  dataVersion: 0,
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  toggleCommandPalette: () =>
    set((state) => ({ commandPaletteOpen: !state.commandPaletteOpen })),
  openQuickCreate: (tab = "task") =>
    set({ quickCreateOpen: true, quickCreateTab: tab }),
  setQuickCreateOpen: (open) => set({ quickCreateOpen: open }),
  setQuickCreateTab: (tab) => set({ quickCreateTab: tab }),
  setMobileMoreOpen: (open) => set({ mobileMoreOpen: open }),
  bumpDataVersion: () =>
    set((state) => ({ dataVersion: state.dataVersion + 1 })),
}));
