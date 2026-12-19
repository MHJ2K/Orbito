"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress";
import type {
  PriorityInsightRow,
  ProjectInsightRow,
} from "@/features/insights/insight-logic";
import { formatMessage, formatNumber, formatPercent } from "@/lib/i18n/formatters";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { cn } from "@/lib/utils/cn";
import type { Locale, TaskPriority } from "@/types/domain";

const PRIORITY_BAR_CLASS: Record<TaskPriority, string> = {
  urgent: "bg-danger",
  high: "bg-warning",
  medium: "bg-accent",
  low: "bg-ink-muted",
};

export interface InsightPriorityCardProps {
  rows: PriorityInsightRow[];
  openTasks: number;
  locale: Locale;
  copy: TranslationDictionary["pages"]["insights"];
  priorityLabels: TranslationDictionary["taskPriority"];
}

export function InsightPriorityCard({
  rows,
  openTasks,
  locale,
  copy,
  priorityLabels,
}: InsightPriorityCardProps) {
  const maxCount = rows.reduce((max, row) => Math.max(max, row.count), 0);

  return (
    <Card aria-labelledby="insights-priority-heading">
      <CardHeader>
        <CardTitle id="insights-priority-heading">
          {copy.priority.title}
        </CardTitle>
        <CardDescription>{copy.priority.description}</CardDescription>
      </CardHeader>
      <CardContent>
        {openTasks === 0 ? (
          <p className="rounded-xl border border-dashed border-border-strong/60 bg-surface-subtle/40 px-4 py-10 text-center text-xs text-ink-secondary">
            {copy.priority.empty}
          </p>
        ) : (
          <ul className="space-y-4">
            {rows.map((row) => (
              <li key={row.priority}>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="flex items-center gap-2 font-semibold text-ink">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "h-2 w-2 rounded-full",
                        PRIORITY_BAR_CLASS[row.priority]
                      )}
                    />
                    {priorityLabels[row.priority]}
                  </span>
                  <span className="text-ink-secondary">
                    {formatMessage(copy.priority.count, {
                      count: formatNumber(row.count, locale),
                    })}
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle"
                >
                  <div
                    className={cn(
                      "h-full origin-left animate-progress-in rounded-full transition-[width] duration-500 rtl:origin-right",
                      PRIORITY_BAR_CLASS[row.priority]
                    )}
                    style={{
                      width: `${maxCount > 0 ? (row.count / maxCount) * 100 : 0}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export interface InsightProjectCardProps {
  rows: ProjectInsightRow[];
  locale: Locale;
  copy: TranslationDictionary["pages"]["insights"];
}

export function InsightProjectCard({
  rows,
  locale,
  copy,
}: InsightProjectCardProps) {
  return (
    <Card aria-labelledby="insights-projects-heading">
      <CardHeader>
        <CardTitle id="insights-projects-heading">
          {copy.projects.title}
        </CardTitle>
        <CardDescription>{copy.projects.description}</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border-strong/60 bg-surface-subtle/40 px-4 py-10 text-center text-xs text-ink-secondary">
            {copy.projects.empty}
          </p>
        ) : (
          <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {rows.map((row) => {
              const name =
                row.id === null ? copy.projects.unassigned : row.name;
              const summary =
                row.total === 0
                  ? copy.projects.noLinkedTasks
                  : formatMessage(
                      row.total === 1
                        ? copy.projects.progressSummaryOne
                        : copy.projects.progressSummaryOther,
                      {
                        completed: formatNumber(row.completed, locale),
                        total: formatNumber(row.total, locale),
                      }
                    );

              return (
                <li key={row.id ?? "unassigned"} className="min-w-0">
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="truncate font-semibold text-ink">
                      {name}
                    </span>
                    {row.total > 0 ? (
                      <span className="shrink-0 font-display text-base font-semibold text-ink">
                        {formatPercent(row.percentage, locale)}
                      </span>
                    ) : null}
                  </div>
                  {row.total > 0 ? (
                    <ProgressBar
                      value={row.completed}
                      max={row.total}
                      label={`${name}: ${summary}`}
                      className="mt-2"
                    />
                  ) : null}
                  <p className="mt-1.5 text-xs text-ink-muted">{summary}</p>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
