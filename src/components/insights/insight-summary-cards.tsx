"use client";

import { CheckCheck, Gauge, ListTodo, Repeat2 } from "lucide-react";
import type { InsightSummary } from "@/features/insights/insight-logic";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { formatMessage, formatNumber, formatPercent } from "@/lib/i18n/formatters";
import type { Locale } from "@/types/domain";

export interface InsightSummaryCardsProps {
  summary: InsightSummary;
  locale: Locale;
  copy: TranslationDictionary["pages"]["insights"];
}

export function InsightSummaryCards({
  summary,
  locale,
  copy,
}: InsightSummaryCardsProps) {
  const days = formatNumber(summary.rangeDays, locale);
  const completionRateText =
    summary.completionRate === null
      ? "—"
      : formatPercent(summary.completionRate, locale);
  const completionRateHint =
    summary.completionRate === null
      ? copy.kpi.completionRateNoTasks
      : formatMessage(copy.kpi.completionRateHint, {
          done: formatNumber(summary.doneTasks, locale),
          total: formatNumber(summary.totalTasks, locale),
        });

  return (
    <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="relative animate-rise overflow-hidden rounded-2xl border border-transparent bg-accent p-5 text-accent-foreground shadow-accent">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-8 -top-10 h-36 w-36 rounded-full border border-current opacity-15"
        >
          <span className="absolute inset-4 rounded-full border border-dashed border-current" />
        </div>
        <dt className="eyebrow relative pe-12 text-[10.5px] text-current opacity-80">
          {copy.kpi.tasksCompleted}
        </dt>
        <span className="absolute end-5 top-5 flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
          <CheckCheck className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <dd className="relative mt-4">
          <span className="block font-display text-[2.6rem] font-semibold leading-none tracking-[-0.05em]">
            {formatNumber(summary.completedTasksInRange, locale)}
          </span>
          <span className="mt-2 block text-xs font-medium opacity-85">
            {formatMessage(copy.kpi.tasksCompletedHint, { days })}
          </span>
        </dd>
      </div>

      <div
        className="relative animate-rise rounded-2xl border border-border bg-surface p-5 shadow-card"
        style={{ animationDelay: "50ms" }}
      >
        <dt className="eyebrow pe-12 text-[10.5px]">
          {copy.kpi.completionRate}
        </dt>
        <span className="absolute end-5 top-5 flex h-9 w-9 items-center justify-center rounded-xl bg-info-soft text-info">
          <Gauge className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <dd className="mt-4">
          <span className="block font-display text-[2.6rem] font-semibold leading-none tracking-[-0.05em] text-ink">
            {completionRateText}
          </span>
          <span className="mt-2 block text-xs font-medium text-ink-secondary">
            {completionRateHint}
          </span>
          <span className="mt-1 block text-[11px] leading-relaxed text-ink-muted">
            {copy.kpi.completionRateDefinition}
          </span>
        </dd>
      </div>

      <div
        className="relative animate-rise rounded-2xl border border-border bg-surface p-5 shadow-card"
        style={{ animationDelay: "100ms" }}
      >
        <dt className="eyebrow pe-12 text-[10.5px]">{copy.kpi.openTasks}</dt>
        <span className="absolute end-5 top-5 flex h-9 w-9 items-center justify-center rounded-xl bg-warning-soft text-warning">
          <ListTodo className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <dd className="mt-4">
          <span className="block font-display text-[2.6rem] font-semibold leading-none tracking-[-0.05em] text-ink">
            {formatNumber(summary.openTasks, locale)}
          </span>
          <span className="mt-2 block text-xs font-medium text-ink-secondary">
            {formatMessage(copy.kpi.openTasksHint, {
              overdue: formatNumber(summary.overdueOpenTasks, locale),
              due: formatNumber(summary.dueTodayOpenTasks, locale),
            })}
          </span>
        </dd>
      </div>

      <div
        className="relative animate-rise rounded-2xl border border-border bg-surface p-5 shadow-card"
        style={{ animationDelay: "150ms" }}
      >
        <dt className="eyebrow pe-12 text-[10.5px]">
          {copy.kpi.habitCheckIns}
        </dt>
        <span className="absolute end-5 top-5 flex h-9 w-9 items-center justify-center rounded-xl bg-success-soft text-success">
          <Repeat2 className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <dd className="mt-4">
          <span className="block font-display text-[2.6rem] font-semibold leading-none tracking-[-0.05em] text-ink">
            {formatNumber(summary.habitCheckInsInRange, locale)}
          </span>
          <span className="mt-2 block text-xs font-medium text-ink-secondary">
            {formatMessage(copy.kpi.habitCheckInsHint, { days })}
          </span>
        </dd>
      </div>
    </dl>
  );
}
