"use client";

import {
  Check,
  CheckCircle2,
  Database,
  Languages,
  Monitor,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
  Trash2,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState, type ComponentType } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { BackupCard } from "@/components/settings/backup-card";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useLocale } from "@/lib/i18n/context";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatNumber } from "@/lib/i18n/formatters";
import { resetAllOrbitoData } from "@/lib/storage/backup";
import { checkDatabaseHealth } from "@/lib/storage/db";
import { DEFAULT_PREFERENCES, updatePreferences } from "@/lib/storage/preferences";
import { cn } from "@/lib/utils/cn";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";
import type { Locale, ThemeMode } from "@/types/domain";

const THEME_OPTIONS: Array<{
  value: ThemeMode;
  icon: ComponentType<{ className?: string }>;
}> = [
  { value: "light", icon: Sun },
  { value: "dark", icon: Moon },
  { value: "system", icon: Monitor },
];

export function SettingsShell() {
  const { locale, direction, dictionary: t, isHydrated, setLocale } = useLocale();
  const { theme, setTheme } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const bumpDataVersion = useUIStore((state) => state.bumpDataVersion);
  const dataVersion = useUIStore((state) => state.dataVersion);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dbHealth, setDbHealth] = useState<{
    schemaVersion: number;
    total: number;
  } | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    checkDatabaseHealth()
      .then((health) => {
        if (cancelled) return;
        const total =
          health.counts.tasks +
          health.counts.projects +
          health.counts.habits +
          health.counts.habitCompletions +
          health.counts.calendarEvents +
          health.counts.notes +
          health.counts.tags;
        setDbHealth({ schemaVersion: health.schemaVersion, total });
        setDbError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setDbError(t.storage.errorUnavailable);
      });
    return () => {
      cancelled = true;
    };
  }, [dataVersion, t.storage.errorUnavailable]);

  const handleThemeChange = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    updatePreferences({ theme: nextTheme });
  };

  const handleLocaleChange = (nextLocale: Locale) => {
    if (nextLocale !== locale) setLocale(nextLocale);
  };

  const handleReset = async () => {
    setBusy(true);
    const res = await resetAllOrbitoData();
    setBusy(false);
    setConfirmOpen(false);
    if (res.ok) {
      const resetDictionary = getDictionary(DEFAULT_PREFERENCES.locale);
      setTheme(DEFAULT_PREFERENCES.theme);
      setLocale(DEFAULT_PREFERENCES.locale);
      bumpDataVersion();
      showToast({
        title: resetDictionary.pages.settings.dataResetToast,
        variant: "success",
      });
    } else {
      showToast({
        title: t.storage.errorGeneric,
        variant: "danger",
      });
    }
  };

  const activeTheme = isHydrated ? theme ?? "system" : "system";
  const themeLabels: Record<ThemeMode, string> = {
    light: t.theme.light,
    dark: t.theme.dark,
    system: t.theme.system,
  };

  const localeOptions: Array<{
    value: Locale;
    label: string;
    code: string;
    directionLabel: string;
  }> = [
    {
      value: "en",
      label: t.locale.english,
      code: t.locale.shortEn,
      directionLabel: t.locale.ltr,
    },
    {
      value: "fa",
      label: t.locale.persian,
      code: t.locale.shortFa,
      directionLabel: t.locale.rtl,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.pages.settings.title}
        description={t.pages.settings.subtitle}
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start gap-3.5 space-y-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-accent-soft text-accent-soft-text">
              <Palette className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2">
                <span>{t.pages.settings.generalSectionTitle}</span>
              </CardTitle>
              <CardDescription className="mt-1">
                {t.pages.settings.generalSectionDescription}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <span className="eyebrow mb-2.5 flex items-center gap-2 text-[10px]">
                <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                {t.locale.label}
              </span>
              <div
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                role="group"
                aria-label={t.locale.label}
              >
                {localeOptions.map((option) => {
                  const selected = locale === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleLocaleChange(option.value)}
                      aria-pressed={selected}
                      className={cn(
                        "group flex min-h-16 items-center gap-3 rounded-2xl border p-3 text-start transition-[border-color,background-color,box-shadow,transform] duration-200 active:scale-[0.985]",
                        selected
                          ? "border-accent bg-accent-soft/60 shadow-[0_0_0_1px_var(--accent-primary)]"
                          : "border-border bg-surface hover:border-border-strong hover:bg-surface-subtle/50"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-xs font-bold",
                          selected
                            ? "bg-accent text-accent-foreground shadow-accent"
                            : "bg-surface-subtle text-ink-secondary"
                        )}
                        dir="ltr"
                      >
                        {option.code}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">
                          {option.label}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-ink-muted">
                          {option.directionLabel}
                        </span>
                      </span>
                      {selected ? (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                          <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="eyebrow mb-2.5 flex items-center gap-2 text-[10px]">
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                {t.theme.label}
              </span>
              <div
                className="grid grid-cols-3 gap-2.5"
                role="group"
                aria-label={t.theme.label}
              >
                {THEME_OPTIONS.map((option) => {
                  const selected = activeTheme === option.value;
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleThemeChange(option.value)}
                      aria-pressed={selected}
                      className={cn(
                        "flex min-h-[5.25rem] flex-col items-start justify-between gap-2.5 rounded-2xl border p-3 text-start transition-[border-color,background-color,box-shadow,transform] duration-200 active:scale-[0.985]",
                        selected
                          ? "border-accent bg-accent-soft/60 shadow-[0_0_0_1px_var(--accent-primary)]"
                          : "border-border bg-surface hover:border-border-strong hover:bg-surface-subtle/50"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-xl transition-colors",
                          selected
                            ? "bg-accent text-accent-foreground shadow-accent"
                            : "bg-surface-subtle text-ink-secondary"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="flex w-full items-center justify-between gap-1.5">
                        <span className="truncate text-xs font-semibold text-ink">
                          {themeLabels[option.value]}
                        </span>
                        {selected ? (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 stroke-[3] text-accent"
                            aria-hidden="true"
                          />
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-xl bg-surface-subtle/55 px-3.5 py-3">
                <dt className="eyebrow text-[9.5px]">
                  {t.locale.directionLabel}
                </dt>
                <dd className="mt-1.5 font-semibold text-ink">
                  {direction === "rtl" ? t.locale.rtl : t.locale.ltr}
                </dd>
              </div>
              <div className="rounded-xl bg-surface-subtle/55 px-3.5 py-3">
                <dt className="eyebrow text-[9.5px]">
                  {t.locale.calendarSystemLabel}
                </dt>
                <dd className="mt-1.5 font-semibold text-ink">
                  {locale === "fa" ? t.locale.jalali : t.locale.gregorian}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start gap-3.5 space-y-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-info-soft text-info">
              <Database className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2">
                <span>{t.pages.settings.storageSectionTitle}</span>
              </CardTitle>
              <CardDescription className="mt-1">
                {t.storage.localOnlyNotice}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/70 bg-surface-subtle/35 px-4 text-xs">
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-secondary">{t.storage.dbStatusLabel}</dt>
                <dd>
                  {dbError ? (
                    <span className="font-semibold text-danger">
                      {t.storage.dbUnavailable}
                    </span>
                  ) : dbHealth ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.storage.dbReady}
                    </span>
                  ) : (
                    <span className="text-ink-muted">{t.common.loading}</span>
                  )}
                </dd>
              </div>
              {dbHealth ? (
                <>
                  <div className="flex items-center justify-between gap-3 py-3">
                    <dt className="text-ink-secondary">
                      {t.storage.schemaVersionLabel}
                    </dt>
                    <dd className="font-display text-sm font-semibold text-ink">
                      {formatNumber(dbHealth.schemaVersion, locale)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-3">
                    <dt className="text-ink-secondary">
                      {t.storage.recordsLabel}
                    </dt>
                    <dd className="font-display text-sm font-semibold text-ink">
                      {formatNumber(dbHealth.total, locale)}
                    </dd>
                  </div>
                </>
              ) : null}
            </dl>

            <div className="rounded-2xl border border-accent/15 bg-accent-soft/45 p-4 text-xs leading-relaxed text-ink-secondary">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-surface text-accent-soft-text shadow-card">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="text-[13px] font-semibold text-ink">
                    {t.pages.settings.privacySectionTitle}
                  </p>
                  <p className="leading-relaxed text-ink-secondary">
                    {t.storage.browserWarning}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmOpen(true)}
                disabled={Boolean(dbError)}
                className="rounded-xl border-danger/25 text-danger hover:border-danger/40 hover:bg-danger-soft"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.pages.settings.resetAction}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <BackupCard
        onDataReplaced={() => {
          bumpDataVersion();
        }}
      />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t.pages.settings.resetConfirmTitle}
        description={t.pages.settings.resetConfirmDescription}
        confirmLabel={t.pages.settings.resetAction}
        variant="danger"
        busy={busy}
        onConfirm={handleReset}
      />
    </div>
  );
}
