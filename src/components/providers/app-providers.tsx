"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";
import { LocaleProvider } from "@/lib/i18n/context";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      storageKey="orbito.theme"
    >
      <LocaleProvider>{children}</LocaleProvider>
    </NextThemesProvider>
  );
}
