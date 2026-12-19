import { addDays } from "date-fns";
import { eventOverlapsRange } from "@/features/calendar/calendar-logic";
import {
  calculateCurrentStreak,
  isHabitCompletedOnDate,
} from "@/features/habits/habit-logic";
import {
  calculateProjectProgress,
  type ProjectProgressSummary,
} from "@/features/projects/project-logic";
import {
  isTaskDone,
  type TaskStatusMap,
} from "@/features/tasks/task-status-logic";
import {
  isTaskOverdue,
  PRIORITY_WEIGHT,
} from "@/features/tasks/task-logic";
import {
  formatISODateFromDate,
  getTodayISODate,
  toLocalDate,
} from "@/lib/dates/format";
import { DEFAULT_DASHBOARD_LAYOUT } from "@/lib/storage/preferences";
import type {
  CalendarEvent,
  DashboardWidgetConfig,
  DashboardWidgetId,
  Habit,
  HabitCompletion,
  ISODateString,
  Project,
  Task,
} from "@/types/domain";

export const DASHBOARD_EVENT_HORIZON_DAYS = 14;

export interface DashboardDataset {
  tasks: Task[];
  projects: Project[];
  habits: Habit[];
  habitCompletions: HabitCompletion[];
  calendarEvents: CalendarEvent[];
}

export interface TodayProgressSummary {
  total: number;
  completed: number;
  remaining: number;
  percentage: number | null;
  completedToday: number;
  overdueOpen: number;
  dueTodayTotal: number;
  dueTodayCompleted: number;
}

export interface ProjectOverviewItem {
  project: Project;
  progress: ProjectProgressSummary;
}

export interface HabitSummaryItem {
  habit: Habit;
  completedToday: boolean;
  currentStreak: number;
}

export interface DashboardSummary {
  todayISO: ISODateString;
  todayProgress: TodayProgressSummary;
  today: {
    overdue: Task[];
    dueToday: Task[];
  };
  upcoming: {
    horizonEndISO: ISODateString;
    deadlines: Task[];
    scheduledTasks: Task[];
    events: CalendarEvent[];
  };
  projects: ProjectOverviewItem[];
  habits: {
    items: HabitSummaryItem[];
    completedTodayCount: number;
    totalActive: number;
  };
}

const PROJECT_STATUS_ORDER: Record<Project["status"], number> = {
  active: 0,
  on_hold: 1,
  not_started: 2,
  completed: 3,
  archived: 4,
};

function comparePriorityThenTitle(a: Task, b: Task): number {
  const weightDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
  if (weightDiff !== 0) return weightDiff;
  return a.title.localeCompare(b.title);
}

function getLocalCompletionDate(task: Task): ISODateString | null {
  if (!task.completedAt) return null;
  const completed = new Date(task.completedAt);
  if (Number.isNaN(completed.getTime())) return null;
  return formatISODateFromDate(completed);
}

function buildTodayProgress(
  tasks: Task[],
  todayISO: ISODateString,
  statusMap?: TaskStatusMap
): TodayProgressSummary {
  const dueToday = tasks.filter((task) => task.dueDate === todayISO);
  const overdueOpen = tasks.filter((task) =>
    isTaskOverdue(task, todayISO, statusMap)
  );
  const overdueCompletedToday = tasks.filter(
    (task) =>
      isTaskDone(task, statusMap) &&
      task.dueDate !== null &&
      task.dueDate < todayISO &&
      getLocalCompletionDate(task) === todayISO
  );

  const dueTodayCompleted = dueToday.filter((task) =>
    isTaskDone(task, statusMap)
  ).length;
  const completed = dueTodayCompleted + overdueCompletedToday.length;
  const total = dueToday.length + overdueOpen.length + overdueCompletedToday.length;
  const remaining = total - completed;
  const completedToday = tasks.filter(
    (task) =>
      isTaskDone(task, statusMap) && getLocalCompletionDate(task) === todayISO
  ).length;

  return {
    total,
    completed,
    remaining,
    percentage: total > 0 ? Math.round((completed / total) * 100) : null,
    completedToday,
    overdueOpen: overdueOpen.length,
    dueTodayTotal: dueToday.length,
    dueTodayCompleted,
  };
}

export function buildDashboardSummary(
  dataset: DashboardDataset,
  todayISO: ISODateString = getTodayISODate(),
  statusMap?: TaskStatusMap
): DashboardSummary {
  const { tasks, projects, habits, habitCompletions, calendarEvents } = dataset;

  const overdue = tasks
    .filter((task) => isTaskOverdue(task, todayISO, statusMap))
    .sort((a, b) => {
      const dateDiff = (a.dueDate ?? "").localeCompare(b.dueDate ?? "");
      if (dateDiff !== 0) return dateDiff;
      return comparePriorityThenTitle(a, b);
    });

  const dueToday = tasks
    .filter((task) => task.dueDate === todayISO)
    .sort((a, b) => {
      const aDone = isTaskDone(a, statusMap);
      const bDone = isTaskDone(b, statusMap);
      if (aDone !== bDone) return aDone ? 1 : -1;
      return comparePriorityThenTitle(a, b);
    });

  const upcomingDeadlines = tasks
    .filter(
      (task) =>
        !isTaskDone(task, statusMap) &&
        task.dueDate !== null &&
        task.dueDate > todayISO
    )
    .sort((a, b) => {
      const dateDiff = (a.dueDate ?? "").localeCompare(b.dueDate ?? "");
      if (dateDiff !== 0) return dateDiff;
      return comparePriorityThenTitle(a, b);
    });

  const upcomingScheduled = upcomingDeadlines.filter(
    (task) => task.scheduledTime !== null
  );

  const todayDate = toLocalDate(todayISO);
  const horizonEndISO = todayDate
    ? formatISODateFromDate(addDays(todayDate, DASHBOARD_EVENT_HORIZON_DAYS))
    : todayISO;
  const upcomingEvents = calendarEvents
    .filter((event) => eventOverlapsRange(event, todayISO, horizonEndISO))
    .sort((a, b) => {
      if (a.startDate !== b.startDate) {
        return a.startDate.localeCompare(b.startDate);
      }
      const aTime = a.allDay ? "00:00" : (a.startTime ?? "00:00");
      const bTime = b.allDay ? "00:00" : (b.startTime ?? "00:00");
      if (aTime !== bTime) return aTime.localeCompare(bTime);
      return a.title.localeCompare(b.title);
    });

  const tasksByProject = new Map<string, Task[]>();
  for (const task of tasks) {
    if (!task.projectId) continue;
    const list = tasksByProject.get(task.projectId) ?? [];
    list.push(task);
    tasksByProject.set(task.projectId, list);
  }

  const projectItems: ProjectOverviewItem[] = projects
    .filter((project) => project.status !== "archived")
    .sort((a, b) => {
      const statusDiff =
        PROJECT_STATUS_ORDER[a.status] - PROJECT_STATUS_ORDER[b.status];
      if (statusDiff !== 0) return statusDiff;
      if (a.deadline === null && b.deadline === null) {
        return a.name.localeCompare(b.name);
      }
      if (a.deadline === null) return 1;
      if (b.deadline === null) return -1;
      const deadlineDiff = a.deadline.localeCompare(b.deadline);
      if (deadlineDiff !== 0) return deadlineDiff;
      return a.name.localeCompare(b.name);
    })
    .map((project) => ({
      project,
      progress: calculateProjectProgress(
        tasksByProject.get(project.id) ?? [],
        todayISO,
        statusMap
      ),
    }));

  const completionsByHabit = new Map<string, HabitCompletion[]>();
  for (const completion of habitCompletions) {
    const list = completionsByHabit.get(completion.habitId) ?? [];
    list.push(completion);
    completionsByHabit.set(completion.habitId, list);
  }

  const habitItems: HabitSummaryItem[] = habits
    .filter((habit) => !habit.archived)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((habit) => ({
      habit,
      completedToday: isHabitCompletedOnDate(
        habit.id,
        habitCompletions,
        todayISO
      ),
      currentStreak: calculateCurrentStreak(
        habit,
        completionsByHabit.get(habit.id) ?? [],
        todayISO
      ),
    }));

  return {
    todayISO,
    todayProgress: buildTodayProgress(tasks, todayISO, statusMap),
    today: { overdue, dueToday },
    upcoming: {
      horizonEndISO,
      deadlines: upcomingDeadlines,
      scheduledTasks: upcomingScheduled,
      events: upcomingEvents,
    },
    projects: projectItems,
    habits: {
      items: habitItems,
      completedTodayCount: habitItems.filter((item) => item.completedToday)
        .length,
      totalActive: habitItems.length,
    },
  };
}

export function normalizeDashboardLayout(
  layout: DashboardWidgetConfig[] | null | undefined
): DashboardWidgetConfig[] {
  const knownIds = new Set<DashboardWidgetId>(
    DEFAULT_DASHBOARD_LAYOUT.map((item) => item.id)
  );
  const providedById = new Map<DashboardWidgetId, DashboardWidgetConfig>();

  if (layout) {
    for (const item of layout) {
      if (knownIds.has(item.id) && !providedById.has(item.id)) {
        providedById.set(item.id, item);
      }
    }
  }

  const ordered: DashboardWidgetConfig[] = Array.from(providedById.values())
    .sort((a, b) => a.order - b.order)
    .map((item) => ({ ...item }));

  for (const fallback of DEFAULT_DASHBOARD_LAYOUT) {
    if (!providedById.has(fallback.id)) {
      ordered.push({ ...fallback });
    }
  }

  return ordered.map((item, index) => ({
    id: item.id,
    visible: item.visible,
    order: index,
  }));
}

export function setDashboardWidgetVisibility(
  layout: DashboardWidgetConfig[],
  id: DashboardWidgetId,
  visible: boolean
): DashboardWidgetConfig[] {
  return normalizeDashboardLayout(layout).map((item) =>
    item.id === id ? { ...item, visible } : item
  );
}

export function moveDashboardWidget(
  layout: DashboardWidgetConfig[],
  id: DashboardWidgetId,
  direction: "up" | "down"
): DashboardWidgetConfig[] {
  const normalized = normalizeDashboardLayout(layout);
  const index = normalized.findIndex((item) => item.id === id);
  if (index === -1) return normalized;

  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= normalized.length) {
    return normalized;
  }

  const next = [...normalized];
  const [moved] = next.splice(index, 1);
  if (!moved) return normalized;
  next.splice(targetIndex, 0, moved);

  return next.map((item, order) => ({ ...item, order }));
}

export function isDefaultDashboardLayout(
  layout: DashboardWidgetConfig[]
): boolean {
  const normalized = normalizeDashboardLayout(layout);
  return normalized.every((item, index) => {
    const fallback = DEFAULT_DASHBOARD_LAYOUT[index];
    return (
      fallback !== undefined &&
      item.id === fallback.id &&
      item.visible === fallback.visible
    );
  });
}
