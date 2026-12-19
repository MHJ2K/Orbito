"use client";

import {
  AlertTriangle,
  BarChart3,
  CalendarRange,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { InsightBarChart } from "@/components/insights/insight-bar-chart";
import {
  InsightPriorityCard,
  InsightProjectCard,
} from "@/components/insights/insight-breakdown-cards";
import { InsightHabitConsistencyCard } from "@/components/insights/insight-habit-consistency-card";
import { InsightSummaryCards } from "@/components/insights/insight-summary-cards";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import {
  buildInsightSummary,
  DEFAULT_INSIGHT_RANGE,
  type InsightRangeDays,
  type InsightsDataset,
} from "@/features/insights/insight-logic";
import { buildStatusMap } from "@/features/tasks/task-status-logic";
import { formatLocalizedDate, getTodayISODate } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/formatters";
import { habitsRepository } from "@/lib/storage/repositories/habits";
import { projectsRepository } from "@/lib/storage/repositories/projects";
import { taskStatusesRepository } from "@/lib/storage/repositories/task-statuses";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { cn } from "@/lib/utils/cn";
import { useUIStore } from "@/stores/ui-store";
import type { TaskStatus } from "@/types/domain";

const EMPTY_DATASET: InsightsDataset = {
  tasks: [],
  projects: [],
  habits: [],
  habitCompletions: [],
};

const RANGE_OPTIONS: readonly InsightRangeDays[] = [7, 30];

async function loadInsightsDataset(): Promise<{
  dataset: InsightsDataset;
  statuses: TaskStatus[];
} | null> {
  const [tasksRes, projectsRes, habitsRes, completionsRes, statusesRes] =
    await Promise.all([
      tasksRepository.getAll(),
      projectsRepository.getAll(),
      habitsRepository.getAll(),
      habitsRepository.getAllCompletions(),
      taskStatusesRepository.getAll(),
    ]);

  if (
    !tasksRes.ok ||
    !projectsRes.ok ||
    !habitsRes.ok ||
    !completionsRes.ok ||
    !statusesRes.ok
  ) {
    return null;
  }

  return {
    dataset: {
      tasks: tasksRes.data,
      projects: projectsRes.data,
      habits: habitsRes.data,
      habitCompletions: completionsRes.data,
    },
    statuses: statusesRes.data,
  };
}

export function InsightsShell() {
  const { locale, direction, dictionary: t } = useLocale();
  const copy = t.pages.insights;
  const dataVersion = useUIStore((state) => state.dataVersion);

  const [dataset, setDataset] = useState<InsightsDataset>(EMPTY_DATASET);
  const [statuses, setStatuses] = useState<TaskStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [rangeDays, setRangeDays] =
    useState<InsightRangeDays>(DEFAULT_INSIGHT_RANGE);

  useEffect(() => {
    let cancelled = false;

    void loadInsightsDataset()
      .then((result) => {
        if (cancelled) return;
        if (!result) {
          setErrorMsg(t.storage.errorGeneric);
          setLoading(false);
          return;
        }
        setDataset(result.dataset);
        setStatuses(result.statuses);
        setErrorMsg(null);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setErrorMsg(t.storage.errorUnavailable);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    dataVersion,
    reloadToken,
    t.storage.errorGeneric,
    t.storage.errorUnavailable,
  ]);

  const todayISO = getTodayISODate();
  const statusMap = useMemo(() => buildStatusMap(statuses), [statuses]);
  const summary = useMemo(
    () => buildInsightSummary(dataset, todayISO, rangeDays, statusMap),
    [dataset, todayISO, rangeDays, statusMap]
  );

  const handleRetry = () => {
    setLoading(true);
    setErrorMsg(null);
    setReloadToken((value) => value + 1);
  };

  const rangePeriodText = formatMessage(copy.rangePeriod, {
    start: formatLocalizedDate(summary.rangeStart, locale, "medium"),
    end: formatLocalizedDate(summary.rangeEnd, locale, "medium"),
  });

  return (
    <div className="space-y-6">
      <PageHeader title={copy.title} description={copy.subtitle} />

      {loading ? (
        <LoadingState label={t.common.loading} rows={4} />
      ) : errorMsg ? (
        <EmptyState
          icon={AlertTriangle}
          title={t.common.loadErrorTitle}
          description={errorMsg}
          action={
            <Button variant="outline" onClick={handleRetry}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.common.retry}</span>
            </Button>
          }
        />
      ) : !summary.hasActivity ? (
        <EmptyState
          icon={BarChart3}
          title={copy.emptyTitle}
          description={copy.emptyDescription}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild size="sm">
                <Link href="/tasks">{copy.emptyTasksAction}</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/habits">{copy.emptyHabitsAction}</Link>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-accent-soft text-accent-soft-text">
                <CalendarRange className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="eyebrow text-[10px]">{copy.rangeLabel}</p>
                <p className="mt-1 font-display text-base font-semibold tracking-tight text-ink">
                  {rangePeriodText}
                </p>
              </div>
            </div>
            <div
              role="group"
              aria-label={copy.rangeLabel}
              className="grid grid-cols-2 gap-1 rounded-full border border-border/80 bg-surface-subtle p-1"
            >
              {RANGE_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={rangeDays === option}
                  onClick={() => setRangeDays(option)}
                  className={cn(
                    "min-h-8 rounded-full px-4 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-200 active:scale-[0.97]",
                    rangeDays === option
                      ? "bg-inverse text-inverse-ink shadow-card"
                      : "text-ink-secondary hover:text-ink"
                  )}
                >
                  {option === 7 ? copy.range7 : copy.range30}
                </button>
              ))}
            </div>
          </div>

          <InsightSummaryCards summary={summary} locale={locale} copy={copy} />

          <div className="grid gap-5 lg:grid-cols-2">
            <Card aria-labelledby="insights-tasks-chart-heading">
              <CardHeader>
                <CardTitle id="insights-tasks-chart-heading">
                  {copy.charts.tasksCompletedTitle}
                </CardTitle>
                <CardDescription>
                  {copy.charts.tasksCompletedDescription}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {summary.completedTasksInRange === 0 ? (
                  <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-border-strong/60 bg-surface-subtle/35 px-4 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent-soft-text">
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="mt-3 max-w-xs text-xs leading-relaxed text-ink-secondary">
                      {copy.charts.tasksCompletedEmpty}
                    </p>
                  </div>
                ) : (
                  <InsightBarChart
                    points={summary.taskCompletionsByDay}
                    locale={locale}
                    direction={direction}
                    rangeDays={rangeDays}
                    weekdayShort={t.pages.tasks.weekdayShort}
                    barColor="accent"
                    tooltipTemplate={copy.charts.tasksTooltip}
                    tableCaption={copy.charts.tasksTableCaption}
                    dateColumnLabel={copy.charts.dateColumn}
                    countColumnLabel={copy.charts.countColumn}
                  />
                )}
              </CardContent>
            </Card>

            <Card aria-labelledby="insights-habits-chart-heading">
              <CardHeader>
                <CardTitle id="insights-habits-chart-heading">
                  {copy.charts.habitCheckInsTitle}
                </CardTitle>
                <CardDescription>
                  {copy.charts.habitCheckInsDescription}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {summary.habitCheckInsInRange === 0 ? (
                  <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-border-strong/60 bg-surface-subtle/35 px-4 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-success-soft text-success">
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="mt-3 max-w-xs text-xs leading-relaxed text-ink-secondary">
                      {copy.charts.habitCheckInsEmpty}
                    </p>
                  </div>
                ) : (
                  <InsightBarChart
                    points={summary.habitCheckInsByDay}
                    locale={locale}
                    direction={direction}
                    rangeDays={rangeDays}
                    weekdayShort={t.pages.tasks.weekdayShort}
                    barColor="success"
                    tooltipTemplate={copy.charts.habitsTooltip}
                    tableCaption={copy.charts.habitsTableCaption}
                    dateColumnLabel={copy.charts.dateColumn}
                    countColumnLabel={copy.charts.countColumn}
                  />
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <InsightHabitConsistencyCard
              rows={summary.activeHabitRows}
              locale={locale}
              copy={copy}
            />
            <InsightPriorityCard
              rows={summary.priorityRows}
              openTasks={summary.openTasks}
              locale={locale}
              copy={copy}
              priorityLabels={t.taskPriority}
            />
          </div>

          <InsightProjectCard
            rows={summary.projectRows}
            locale={locale}
            copy={copy}
          />
        </div>
      )}
    </div>
  );
}
