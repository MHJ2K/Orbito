"use client";

import { DirectionProvider } from "@radix-ui/react-direction";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";
import { getLocaleDirection } from "@/lib/i18n/formatters";
import type { TranslationDictionary } from "@/lib/i18n/types";
import {
  loadPreferences,
  PREFERENCES_STORAGE_KEY,
  updatePreferences,
} from "@/lib/storage/preferences";
import type { Direction, Locale } from "@/types/domain";

const localeListeners = new Set<() => void>();
let lastRawLocalePref: string | null | undefined = undefined;
let cachedLocale: Locale = "en";

function subscribeLocale(listener: () => void): () => void {
  localeListeners.add(listener);
  return () => {
    localeListeners.delete(listener);
  };
}

function getClientLocale(): Locale {
  if (typeof window === "undefined") {
    return "en";
  }
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (raw !== lastRawLocalePref) {
      lastRawLocalePref = raw;
      cachedLocale = loadPreferences().locale;
    }
    return cachedLocale;
  } catch {
    return cachedLocale;
  }
}

function getServerLocale(): Locale {
  return "en";
}

function applyDocumentLocale(locale: Locale): void {
  if (typeof document === "undefined") return;
  const dir = getLocaleDirection(locale);
  const root = document.documentElement;
  if (root.lang !== locale) {
    root.lang = locale;
  }
  if (root.dir !== dir) {
    root.dir = dir;
  }
}

function subscribeHydration(): () => void {
  return () => {};
}

interface LocaleContextValue {
  locale: Locale;
  direction: Direction;
  dictionary: TranslationDictionary;
  isHydrated: boolean;
  setLocale: (nextLocale: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(
    subscribeLocale,
    getClientLocale,
    getServerLocale
  );

  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false
  );

  useEffect(() => {
    applyDocumentLocale(locale);
  }, [locale]);

  const setLocale = useCallback((nextLocale: Locale) => {
    cachedLocale = nextLocale;
    updatePreferences({ locale: nextLocale });
    try {
      lastRawLocalePref = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    } catch {
      lastRawLocalePref = undefined;
    }
    applyDocumentLocale(nextLocale);
    for (const listener of localeListeners) {
      listener();
    }
  }, []);

  const direction = getLocaleDirection(locale);
  const dictionary = DICTIONARIES[locale];

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      direction,
      dictionary,
      isHydrated,
      setLocale,
    }),
    [locale, direction, dictionary, isHydrated, setLocale]
  );

  return (
    <LocaleContext.Provider value={value}>
      <DirectionProvider dir={direction}>{children}</DirectionProvider>
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used within a LocaleProvider");
  }
  return ctx;
}

export function useTranslation(): TranslationDictionary {
  return useLocale().dictionary;
}
