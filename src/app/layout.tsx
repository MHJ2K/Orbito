import type { Metadata } from "next";
import {
  Instrument_Sans,
  JetBrains_Mono,
  Space_Grotesk,
  Vazirmatn,
} from "next/font/google";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { AppProviders } from "@/components/providers/app-providers";
import "./globals.css";

const latinFont = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});

const displayFont = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space",
  display: "swap",
});

const persianFont = Vazirmatn({
  subsets: ["arabic", "latin"],
  variable: "--font-vazir",
  display: "swap",
});

const monoFont = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Orbito — Personal Workspace",
  description:
    "Local-first personal workspace for tasks, projects, calendar, habits, and notes.",
};

const PRE_HYDRATION_LOCALE_SCRIPT = `
(function() {
  try {
    var raw = localStorage.getItem("orbito.preferences.v1");
    if (!raw) return;
    var prefs = JSON.parse(raw);
    if (prefs && prefs.locale === "fa") {
      document.documentElement.lang = "fa";
      document.documentElement.dir = "rtl";
    } else if (prefs && prefs.locale === "en") {
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={`${latinFont.variable} ${displayFont.variable} ${persianFont.variable} ${monoFont.variable}`}
    >
      <head>
        {/*
          Orbito ships its own light/dark/system theme. Ask Dark Reader not to
          rewrite colors and SVG attributes before hydration, which otherwise
          causes React hydration mismatches.
        */}
        <meta name="darkreader-lock" />
        <script
          dangerouslySetInnerHTML={{ __html: PRE_HYDRATION_LOCALE_SCRIPT }}
        />
      </head>
      <body className="antialiased">
        <AppProviders>
          <AppShell>{children}</AppShell>
        </AppProviders>
      </body>
    </html>
  );
}
