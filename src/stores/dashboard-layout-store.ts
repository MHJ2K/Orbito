import { useSyncExternalStore } from "react";
import { normalizeDashboardLayout } from "@/features/dashboard/dashboard-logic";
import {
  loadPreferences,
  PREFERENCES_STORAGE_KEY,
  savePreferences,
  subscribePreferences,
} from "@/lib/storage/preferences";
import type { DashboardWidgetConfig } from "@/types/domain";

const SERVER_SNAPSHOT: DashboardWidgetConfig[] =
  normalizeDashboardLayout(undefined);
const listeners = new Set<() => void>();
let lastRaw: string | null | undefined = undefined;
let cachedLayout: DashboardWidgetConfig[] = SERVER_SNAPSHOT;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const unsubscribePreferences = subscribePreferences(listener);
  return () => {
    listeners.delete(listener);
    unsubscribePreferences();
  };
}

function getSnapshot(): DashboardWidgetConfig[] {
  if (typeof window === "undefined") {
    return SERVER_SNAPSHOT;
  }

  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (raw !== lastRaw) {
      lastRaw = raw;
      cachedLayout = normalizeDashboardLayout(
        loadPreferences().dashboardLayout
      );
    }
    return cachedLayout;
  } catch {
    return cachedLayout;
  }
}

function getServerSnapshot(): DashboardWidgetConfig[] {
  return SERVER_SNAPSHOT;
}

export function persistDashboardLayout(
  layout: DashboardWidgetConfig[]
): boolean {
  const normalized = normalizeDashboardLayout(layout);
  const saved = savePreferences({
    ...loadPreferences(),
    dashboardLayout: normalized,
  });
  if (!saved) return false;

  cachedLayout = normalized;
  try {
    lastRaw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
  } catch {
    lastRaw = undefined;
  }
  for (const listener of listeners) {
    listener();
  }
  return true;
}

export function useDashboardLayout(): DashboardWidgetConfig[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
