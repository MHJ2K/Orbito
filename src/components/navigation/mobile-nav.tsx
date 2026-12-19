"use client";

import {
  Globe,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
} from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  isNavItemActive,
  PRIMARY_NAV_ITEMS,
} from "@/components/navigation/nav-items";
import { OrbitoLogo } from "@/components/shared/orbito-mark";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLocale } from "@/lib/i18n/context";
import { updatePreferences } from "@/lib/storage/preferences";
import { cn } from "@/lib/utils/cn";
import { useUIStore } from "@/stores/ui-store";

export function MobileNav() {
  const pathname = usePathname();
  const { locale, dictionary: t, isHydrated, setLocale } = useLocale();
  const { resolvedTheme, setTheme } = useTheme();
  const setCommandPaletteOpen = useUIStore(
    (state) => state.setCommandPaletteOpen
  );
  const openQuickCreate = useUIStore((state) => state.openQuickCreate);
  const mobileMoreOpen = useUIStore((state) => state.mobileMoreOpen);
  const setMobileMoreOpen = useUIStore((state) => state.setMobileMoreOpen);

  const primaryTabs = PRIMARY_NAV_ITEMS.filter((item) => item.mobilePrimary);
  const secondaryItems = PRIMARY_NAV_ITEMS.filter((item) => !item.mobilePrimary);
  const isSecondaryActive =
    isHydrated &&
    secondaryItems.some((item) => isNavItemActive(pathname, item.href));

  const isDark = isHydrated && resolvedTheme === "dark";

  const toggleTheme = () => {
    const next = isDark ? "light" : "dark";
    setTheme(next);
    updatePreferences({ theme: next });
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border/60 bg-canvas/85 px-4 backdrop-blur-xl md:hidden">
        <Link
          href="/"
          aria-label={t.app.name}
          className="rounded-xl transition-opacity hover:opacity-85"
        >
          <OrbitoLogo label={t.app.name} />
        </Link>

        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label={t.nav.searchCommand}
            className="h-9 w-9 rounded-xl text-ink-secondary"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="primary"
            size="icon"
            onClick={() => openQuickCreate("task")}
            aria-label={t.nav.quickCreate}
            className="h-9 w-9 rounded-xl"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:hidden">
        <nav
          aria-label={t.nav.mobileNavigation}
          className="pointer-events-auto mx-auto grid h-[66px] max-w-md grid-cols-5 items-center gap-0.5 rounded-[22px] border border-border/80 bg-surface/92 px-1.5 shadow-lift backdrop-blur-xl"
        >
          {primaryTabs.map((item) => {
            const active = isHydrated && isNavItemActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[10.5px] font-semibold transition-colors duration-200",
                  active
                    ? "text-accent"
                    : "text-ink-muted hover:text-ink"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-10 items-center justify-center rounded-full transition-[background-color,transform] duration-200",
                    active && "bg-accent-soft"
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate px-0.5">
                  {t.nav[item.id]}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMoreOpen(true)}
            aria-expanded={mobileMoreOpen}
            aria-haspopup="dialog"
            className={cn(
              "flex h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[10.5px] font-semibold transition-colors duration-200",
              isSecondaryActive
                ? "text-accent"
                : "text-ink-muted hover:text-ink"
            )}
          >
            <span
              className={cn(
                "flex h-7 w-10 items-center justify-center rounded-full transition-[background-color] duration-200",
                isSecondaryActive && "bg-accent-soft"
              )}
            >
              <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span>{t.nav.more}</span>
          </button>
        </nav>
      </div>

      <Dialog open={mobileMoreOpen} onOpenChange={setMobileMoreOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <OrbitoLogo label={t.app.name} />
            </DialogTitle>
            <DialogDescription>{t.app.tagline}</DialogDescription>
          </DialogHeader>

          <nav aria-label={t.nav.more} className="space-y-1.5">
            {secondaryItems.map((item) => {
              const active = isNavItemActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setMobileMoreOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors",
                    active
                      ? "bg-inverse text-inverse-ink shadow-card"
                      : "text-ink hover:bg-surface-subtle"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-[18px] w-[18px] shrink-0",
                      active ? "text-inverse-accent" : "text-ink-muted"
                    )}
                    aria-hidden="true"
                  />
                  <span>{t.nav[item.id]}</span>
                </Link>
              );
            })}
          </nav>

          <div className="grid grid-cols-2 gap-2 border-t border-border pt-4">
            <Button
              variant="outline"
              size="md"
              onClick={() => setLocale(locale === "en" ? "fa" : "en")}
            >
              <Globe className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <span>{locale === "en" ? "فارسی" : "English"}</span>
            </Button>
            <Button variant="outline" size="md" onClick={toggleTheme}>
              {isDark ? (
                <Sun className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              )}
              <span>{isDark ? t.theme.light : t.theme.dark}</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
