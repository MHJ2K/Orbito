"use client";

import { AlertTriangle, EyeOff, Plus, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CustomizeDashboardDialog } from "@/components/dashboard/customize-dashboard-dialog";
import { HabitsWidget } from "@/components/dashboard/habits-widget";
import { ProjectsWidget } from "@/components/dashboard/projects-widget";
import { QuickActionsWidget } from "@/components/dashboard/quick-actions-widget";
import { TodayProgressWidget } from "@/components/dashboard/today-progress-widget";
import { TodayTasksWidget } from "@/components/dashboard/today-tasks-widget";
import { UpcomingWidget } from "@/components/dashboard/upcoming-widget";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import {
  buildDashboardSummary,
  normalizeDashboardLayout,
  type DashboardDataset,
} from "@/features/dashboard/dashboard-logic";
import {
  buildStatusMap,
  getDoneStatusId,
  getReopenStatusId,
  getStatusKind,
  isTaskDone,
} from "@/features/tasks/task-status-logic";
import { changeTaskStatus } from "@/features/tasks/task-operations";
import { formatLocalizedDate, getTodayISODate } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils/cn";
import { DEFAULT_DASHBOARD_LAYOUT } from "@/lib/storage/preferences";
import { calendarRepository } from "@/lib/storage/repositories/calendar";
import { habitsRepository } from "@/lib/storage/repositories/habits";
import { projectsRepository } from "@/lib/storage/repositories/projects";
import { taskStatusesRepository } from "@/lib/storage/repositories/task-statuses";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { useDashboardLayout, persistDashboardLayout } from "@/stores/dashboard-layout-store";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";
import type {
  DashboardWidgetConfig,
  DashboardWidgetId,
  Habit,
  Task,
  TaskStatus,
} from "@/types/domain";

const EMPTY_DATASET: DashboardDataset = {
  tasks: [],
  projects: [],
  habits: [],
  habitCompletions: [],
  calendarEvents: [],
};

const WIDGET_SPANS: Record<DashboardWidgetId, string> = {
  today_progress: "lg:col-span-12",
  today_tasks: "lg:col-span-7",
  upcoming: "lg:col-span-5",
  projects_overview: "lg:col-span-7",
  habit_summary: "lg:col-span-5",
  quick_actions: "lg:col-span-12",
};

function getTimeGreeting(
  overview: ReturnType<typeof useLocale>["dictionary"]["pages"]["overview"]
): string {
  const hour = new Date().getHours();
  if (hour < 12) return overview.greetingMorning;
  if (hour < 18) return overview.greetingAfternoon;
  return overview.greetingEvening;
}

async function loadDashboardDataset(): Promise<{
  dataset: DashboardDataset;
  statuses: TaskStatus[];
} | null> {
  const [
    tasksRes,
    projectsRes,
    habitsRes,
    completionsRes,
    eventsRes,
    statusesRes,
  ] = await Promise.all([
    tasksRepository.getAll(),
    projectsRepository.getAll(),
    habitsRepository.getAll(),
    habitsRepository.getAllCompletions(),
    calendarRepository.getAll(),
    taskStatusesRepository.getAll(),
  ]);

  if (
    !tasksRes.ok ||
    !projectsRes.ok ||
    !habitsRes.ok ||
    !completionsRes.ok ||
    !eventsRes.ok ||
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
      calendarEvents: eventsRes.data,
    },
    statuses: statusesRes.data,
  };
}

export function OverviewShell() {
  const { locale, dictionary: t, isHydrated } = useLocale();
  const dataVersion = useUIStore((state) => state.dataVersion);
  const bumpDataVersion = useUIStore((state) => state.bumpDataVersion);
  const openQuickCreate = useUIStore((state) => state.openQuickCreate);
  const layout = useDashboardLayout();
  const showToast = useToastStore((state) => state.showToast);

  const [dataset, setDataset] = useState<DashboardDataset>(EMPTY_DATASET);
  const [statuses, setStatuses] = useState<TaskStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void loadDashboardDataset()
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
    () => buildDashboardSummary(dataset, todayISO, statusMap),
    [dataset, todayISO, statusMap]
  );

  const visibleWidgets = useMemo(
    () =>
      [...layout]
        .filter((item) => item.visible)
        .sort((a, b) => a.order - b.order),
    [layout]
  );

  const greeting = isHydrated
    ? getTimeGreeting(t.pages.overview)
    : t.pages.overview.title;

  const handleRetry = () => {
    setLoading(true);
    setErrorMsg(null);
    setReloadToken((value) => value + 1);
  };

  const handleLayoutChange = (nextLayout: DashboardWidgetConfig[]) => {
    if (!persistDashboardLayout(nextLayout)) {
      showToast({
        title: t.pages.overview.layoutSaveError,
        variant: "danger",
      });
    }
  };

  const handleRestoreDefaults = () => {
    if (!persistDashboardLayout(DEFAULT_DASHBOARD_LAYOUT)) {
      showToast({
        title: t.pages.overview.layoutSaveError,
        variant: "danger",
      });
      return;
    }
    showToast({
      title: t.pages.overview.layoutRestoredToast,
      variant: "success",
    });
  };

  const handleToggleTask = async (task: Task) => {
    const nextStatusId = isTaskDone(task, statusMap)
      ? getReopenStatusId(statuses, task.projectId)
      : getDoneStatusId(statuses, task.projectId);
    const result = await changeTaskStatus(task, nextStatusId, {
      statuses,
      statusMap,
    });
    if (!result.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }

    if (getStatusKind(nextStatusId, statusMap) === "done") {
      showToast({
        title: result.spawnedRecurring
          ? t.pages.overview.todayTasks.recurringToast
          : t.pages.overview.todayTasks.completedToast,
        variant: "success",
      });
    }
    bumpDataVersion();
  };

  const handleToggleHabit = async (habit: Habit) => {
    const result = await habitsRepository.toggleCompletion(habit.id, todayISO);
    if (!result.ok) {
      showToast({
        title: t.pages.overview.habitsWidget.toggleErrorToast,
        variant: "danger",
      });
      return;
    }
    bumpDataVersion();
  };

  const renderWidget = (id: DashboardWidgetId) => {
    switch (id) {
      case "today_progress":
        return <TodayProgressWidget progress={summary.todayProgress} />;
      case "today_tasks":
        return (
          <TodayTasksWidget
            overdue={summary.today.overdue}
            dueToday={summary.today.dueToday}
            statusMap={statusMap}
            onToggleTask={(task) => {
              void handleToggleTask(task);
            }}
          />
        );
      case "upcoming":
        return (
          <UpcomingWidget
            deadlines={summary.upcoming.deadlines}
            scheduledTasks={summary.upcoming.scheduledTasks}
            events={summary.upcoming.events}
          />
        );
      case "projects_overview":
        return (
          <ProjectsWidget
            items={summary.projects}
            onCreateProject={() => openQuickCreate("project")}
          />
        );
      case "habit_summary":
        return (
          <HabitsWidget
            items={summary.habits.items}
            completedTodayCount={summary.habits.completedTodayCount}
            totalActive={summary.habits.totalActive}
            onToggleHabit={(habit) => {
              void handleToggleHabit(habit);
            }}
            onCreateHabit={() => openQuickCreate("habit")}
          />
        );
      case "quick_actions":
        return <QuickActionsWidget onQuickCreate={openQuickCreate} />;
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow={
          isHydrated ? formatLocalizedDate(todayISO, locale, "full") : undefined
        }
        title={greeting}
        description={t.pages.overview.subtitle}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => setCustomizeOpen(true)}
              aria-label={t.pages.overview.customizeAction}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>{t.pages.overview.customizeAction}</span>
            </Button>
            <Button onClick={() => openQuickCreate("task")}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.nav.quickCreate}</span>
            </Button>
          </>
        }
      />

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
      ) : visibleWidgets.length === 0 ? (
        <EmptyState
          icon={EyeOff}
          title={t.pages.overview.allHiddenTitle}
          description={t.pages.overview.allHiddenDescription}
          action={
            <Button onClick={handleRestoreDefaults}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.pages.overview.restoreDefaults}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {visibleWidgets.map((item, index) => (
            <div
              key={item.id}
              className={cn(
                "min-w-0 animate-rise",
                WIDGET_SPANS[item.id]
              )}
              style={{ animationDelay: `${Math.min(index, 6) * 55}ms` }}
            >
              {renderWidget(item.id)}
            </div>
          ))}
        </div>
      )}

      <CustomizeDashboardDialog
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        layout={normalizeDashboardLayout(layout)}
        onLayoutChange={handleLayoutChange}
        onRestoreDefaults={handleRestoreDefaults}
      />
    </div>
  );
}
