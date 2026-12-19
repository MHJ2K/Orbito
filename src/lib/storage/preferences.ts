import { userPreferencesSchema } from "@/lib/validation/schemas";
import type { DashboardWidgetConfig, UserPreferences } from "@/types/domain";

export const PREFERENCES_STORAGE_KEY = "orbito.preferences.v1";

const preferenceListeners = new Set<() => void>();

/** Notifies in-memory preference subscribers after localStorage is updated. */
export function subscribePreferences(listener: () => void): () => void {
  preferenceListeners.add(listener);
  return () => {
    preferenceListeners.delete(listener);
  };
}

function notifyPreferencesChanged(): void {
  for (const listener of preferenceListeners) {
    listener();
  }
}

export const DEFAULT_DASHBOARD_LAYOUT: DashboardWidgetConfig[] = [
  { id: "today_progress", visible: true, order: 0 },
  { id: "today_tasks", visible: true, order: 1 },
  { id: "upcoming", visible: true, order: 2 },
  { id: "projects_overview", visible: true, order: 3 },
  { id: "habit_summary", visible: true, order: 4 },
  { id: "quick_actions", visible: true, order: 5 },
];

export const DEFAULT_PREFERENCES: UserPreferences = {
  locale: "en",
  theme: "system",
  sidebarCollapsed: false,
  dashboardLayout: DEFAULT_DASHBOARD_LAYOUT,
};

export function loadPreferences(): UserPreferences {
  if (typeof window === "undefined") {
    return DEFAULT_PREFERENCES;
  }

  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_PREFERENCES;
    }

    const parsed: unknown = JSON.parse(raw);
    const result = userPreferencesSchema.safeParse(parsed);
    if (!result.success) {
      return DEFAULT_PREFERENCES;
    }
    return result.data;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(preferences: UserPreferences): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    const validated = userPreferencesSchema.parse(preferences);
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify(validated)
    );
    notifyPreferencesChanged();
    return true;
  } catch {
    return false;
  }
}

export function updatePreferences(
  partial: Partial<UserPreferences>
): UserPreferences {
  const current = loadPreferences();
  const next: UserPreferences = {
    ...current,
    ...partial,
  };
  savePreferences(next);
  return next;
}
