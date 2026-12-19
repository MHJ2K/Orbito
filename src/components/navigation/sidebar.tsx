"use client";

import {
  Globe,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Sun,
} from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useSyncExternalStore, type ReactNode } from "react";
import {
  isNavItemActive,
  PRIMARY_NAV_ITEMS,
  type NavItemConfig,
} from "@/components/navigation/nav-items";
import { DirectionalIcon } from "@/components/shared/directional-icon";
import { OrbitoLogo } from "@/components/shared/orbito-mark";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLocale } from "@/lib/i18n/context";
import {
  loadPreferences,
  PREFERENCES_STORAGE_KEY,
  subscribePreferences,
  updatePreferences,
} from "@/lib/storage/preferences";
import { cn } from "@/lib/utils/cn";
import { useUIStore } from "@/stores/ui-store";

const sidebarListeners = new Set<() => void>();
let lastRawPref: string | null | undefined = undefined;
let cachedCollapsed = false;

function subscribeSidebar(listener: () => void): () => void {
  sidebarListeners.add(listener);
  const unsubscribePreferences = subscribePreferences(listener);
  return () => {
    sidebarListeners.delete(listener);
    unsubscribePreferences();
  };
}

function getSidebarCollapsedSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (raw !== lastRawPref) {
      lastRawPref = raw;
      cachedCollapsed = loadPreferences().sidebarCollapsed;
    }
    return cachedCollapsed;
  } catch {
    return cachedCollapsed;
  }
}

function LocalStatus({ compact = false }: { compact?: boolean }) {
  const t = useLocale().dictionary;
  if (compact) {
    return (
      <span className="flex justify-center py-1" title={t.storage.dbReady}>
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full bg-success opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
        </span>
        <span className="sr-only">{t.storage.dbReady}</span>
      </span>
    );
  }
  return (
    <p className="flex items-center gap-2 px-2 text-[11px] font-medium text-ink-muted">
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full bg-success opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
      </span>
      <span className="truncate">{t.storage.dbReady}</span>
    </p>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const { locale, direction, dictionary: t, isHydrated, setLocale } = useLocale();
  const tooltipSide = direction === "rtl" ? "left" : "right";
  const { resolvedTheme, setTheme } = useTheme();
  const setCommandPaletteOpen = useUIStore(
    (state) => state.setCommandPaletteOpen
  );
  const openQuickCreate = useUIStore((state) => state.openQuickCreate);

  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    getSidebarCollapsedSnapshot,
    () => false
  );

  const toggleCollapsed = useCallback(() => {
    const next = !cachedCollapsed;
    cachedCollapsed = next;
    updatePreferences({ sidebarCollapsed: next });
    try {
      lastRawPref = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    } catch {
      lastRawPref = undefined;
    }
    for (const listener of sidebarListeners) {
      listener();
    }
  }, []);

  const toggleTheme = () => {
    const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    updatePreferences({ theme: nextTheme });
  };

  const toggleLocale = () => {
    setLocale(locale === "en" ? "fa" : "en");
  };

  const isDark = isHydrated && resolvedTheme === "dark";

  const settingsItem = PRIMARY_NAV_ITEMS.find((item) => item.id === "settings");
  const workspaceItems = PRIMARY_NAV_ITEMS.filter(
    (item) => item.id !== "settings"
  );

  const renderNavLink = (item: NavItemConfig): ReactNode => {
    // Wait for hydration: the static 404 fallback is served for URLs whose
    // active item cannot be known when its HTML is prerendered.
    const active = isHydrated && isNavItemActive(pathname, item.href);
    const Icon = item.icon;
    const label = t.nav[item.id];

    const linkEl = (
      <Link
        key={item.id}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "group/nav relative flex h-10 items-center gap-3 rounded-xl px-3 text-[13.5px] font-semibold transition-[background-color,color,box-shadow,transform] duration-200 active:scale-[0.985]",
          collapsed && "justify-center px-0",
          active
            ? "bg-inverse text-inverse-ink shadow-card"
            : "text-ink-secondary hover:bg-surface-subtle hover:text-ink"
        )}
      >
        <Icon
          className={cn(
            "h-[18px] w-[18px] shrink-0 transition-colors",
            active
              ? "text-inverse-accent"
              : "text-ink-muted group-hover/nav:text-ink"
          )}
          aria-hidden="true"
        />
        {!collapsed ? <span className="truncate">{label}</span> : null}
        {active && !collapsed ? (
          <span
            aria-hidden="true"
            className="ms-auto h-1.5 w-1.5 rounded-full bg-inverse-accent"
          />
        ) : null}
      </Link>
    );

    if (collapsed) {
      return (
        <Tooltip key={item.id}>
          <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
          <TooltipContent side={tooltipSide}>{label}</TooltipContent>
        </Tooltip>
      );
    }

    return linkEl;
  };

  return (
    <aside
      aria-label={t.nav.primaryNavigation}
      className={cn(
        "hidden transition-[width] duration-300 ease-out md:sticky md:top-0 md:flex md:h-dvh md:shrink-0 md:flex-col md:border-e md:border-border/70 md:bg-surface/85 md:backdrop-blur-xl",
        collapsed ? "md:w-[78px]" : "md:w-[264px]"
      )}
    >
      <div
        className={cn(
          "flex h-[76px] shrink-0 items-center border-b border-border/60 px-4",
          collapsed ? "justify-center" : "justify-between"
        )}
      >
        <Link
          href="/"
          aria-label={t.app.name}
          className="rounded-xl py-1 transition-opacity hover:opacity-85"
        >
          <OrbitoLogo label={t.app.name} collapsed={collapsed} />
        </Link>

        {!collapsed ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleCollapsed}
            aria-label={t.nav.collapseSidebar}
            className="h-8 w-8 rounded-lg text-ink-muted hover:text-ink"
          >
            <DirectionalIcon icon={PanelLeftClose} className="h-4 w-4" />
          </Button>
        ) : null}
      </div>

      <div className={cn("space-y-2.5 p-3", collapsed && "px-3.5")}>
        {collapsed ? (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="primary"
                  size="icon"
                  onClick={() => openQuickCreate("task")}
                  aria-label={t.nav.quickCreate}
                  className="w-full"
                >
                  <Plus className="h-4.5 w-4.5" aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side={tooltipSide}>{t.nav.quickCreate}</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setCommandPaletteOpen(true)}
                  aria-label={t.nav.searchCommand}
                  className="w-full"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side={tooltipSide}>{t.nav.searchCommand}</TooltipContent>
            </Tooltip>
          </>
        ) : (
          <>
            <Button
              variant="primary"
              size="md"
              onClick={() => openQuickCreate("task")}
              className="group h-11 w-full justify-start rounded-xl px-3.5 text-[13.5px]"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span>{t.nav.quickCreate}</span>
            </Button>

            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-border/80 bg-surface-subtle/50 px-3 text-[13px] text-ink-secondary transition-[background-color,border-color,color] duration-200 hover:border-border-strong hover:bg-surface-subtle hover:text-ink"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <span className="truncate">{t.common.search}</span>
              </span>
              <kbd
                dir="ltr"
                className="shrink-0 rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-muted shadow-[0_1px_0_var(--border)]"
              >
                ⌘K
              </kbd>
            </button>
          </>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-3 pt-1">
        {collapsed ? (
          <div className="mb-1 h-px bg-border/60" aria-hidden="true" />
        ) : (
          <p className="eyebrow px-3 pb-2 pt-3 text-[10px]">
            {t.app.tagline}
          </p>
        )}
        <div className="space-y-1">
          {workspaceItems.map((item) => renderNavLink(item))}
        </div>
        {settingsItem ? (
          <>
            <div className="mx-2 my-3 h-px bg-border/60" aria-hidden="true" />
            {renderNavLink(settingsItem)}
          </>
        ) : null}
      </nav>

      <div
        className={cn(
          "mt-auto border-t border-border/60 p-3",
          collapsed && "px-3.5"
        )}
      >
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <LocalStatus compact />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={toggleLocale}
                  aria-label={t.locale.label}
                  className="w-full text-[11px] font-bold tracking-wide"
                >
                  {locale === "en" ? t.locale.shortFa : t.locale.shortEn}
                </Button>
              </TooltipTrigger>
              <TooltipContent side={tooltipSide}>{t.locale.label}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={toggleTheme}
                  aria-label={t.theme.toggleTheme}
                  className="w-full"
                >
                  {isDark ? (
                    <Sun className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Moon className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side={tooltipSide}>{t.theme.toggleTheme}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleCollapsed}
                  aria-label={t.nav.expandSidebar}
                  className="w-full text-ink-muted"
                >
                  <DirectionalIcon icon={PanelLeftOpen} className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side={tooltipSide}>{t.nav.expandSidebar}</TooltipContent>
            </Tooltip>
          </div>
        ) : (
          <div className="space-y-3">
            <LocalStatus />
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleLocale}
                aria-label={t.locale.label}
                className="h-9 flex-1 justify-start rounded-xl px-3 text-xs text-ink-secondary hover:text-ink"
              >
                <Globe className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                <span>{locale === "en" ? "فارسی" : "English"}</span>
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={toggleTheme}
                aria-label={t.theme.toggleTheme}
                className="h-9 w-9 rounded-xl text-ink-secondary hover:text-ink"
              >
                {isDark ? (
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
