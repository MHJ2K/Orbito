import { addDays } from "date-fns";
import { calculateCurrentStreak } from "@/features/habits/habit-logic";
import { calculateProjectProgress } from "@/features/projects/project-logic";
import {
  isTaskDone,
  type TaskStatusMap,
} from "@/features/tasks/task-status-logic";
import {
  formatISODateFromDate,
  parseISODate,
  toLocalDate,
} from "@/lib/dates/format";
import { gregorianToJalali } from "@/lib/dates/jalali";
import { formatNumber } from "@/lib/i18n/formatters";
import type {
  Habit,
  HabitCompletion,
  ISODateString,
  ISOTimestamp,
  Locale,
  Project,
  Task,
  TaskPriority,
} from "@/types/domain";

export type InsightRangeDays = 7 | 30;

export const DEFAULT_INSIGHT_RANGE: InsightRangeDays = 7;

export const TASK_PRIORITY_ORDER: readonly TaskPriority[] = [
  "urgent",
  "high",
  "medium",
  "low",
];

export interface InsightsDataset {
  tasks: Task[];
  projects: Project[];
  habits: Habit[];
  habitCompletions: HabitCompletion[];
}

export interface DailyInsightPoint {
  date: ISODateString;
  count: number;
}

export interface HabitInsightRow {
  habit: Habit;
  checkInsInRange: number;
  currentStreak: number;
}

export interface PriorityInsightRow {
  priority: TaskPriority;
  count: number;
}

export interface ProjectInsightRow {
  /** Null represents tasks that are not linked to any stored project. */
  id: string | null;
  name: string;
  total: number;
  completed: number;
  remaining: number;
  percentage: number;
}

export interface InsightSummary {
  rangeDays: InsightRangeDays;
  dates: ISODateString[];
  rangeStart: ISODateString;
  rangeEnd: ISODateString;
  totalTasks: number;
  doneTasks: number;
  openTasks: number;
  overdueOpenTasks: number;
  dueTodayOpenTasks: number;
  /** Whole-number percentage of all stored tasks marked done, or null when there are no tasks. */
  completionRate: number | null;
  completedTasksInRange: number;
  taskCompletionsByDay: DailyInsightPoint[];
  habitCheckInsByDay: DailyInsightPoint[];
  habitCheckInsInRange: number;
  activeHabitRows: HabitInsightRow[];
  priorityRows: PriorityInsightRow[];
  projectRows: ProjectInsightRow[];
  hasActivity: boolean;
}

/** Returns inclusive canonical local dates oldest-first for the selected range ending on todayISO. */
export function getInsightRangeDates(
  rangeDays: InsightRangeDays,
  todayISO: ISODateString
): ISODateString[] {
  const endDate = toLocalDate(todayISO);
  if (!endDate) return [];

  return Array.from({ length: rangeDays }, (_, index) =>
    formatISODateFromDate(addDays(endDate, index - (rangeDays - 1)))
  );
}

function getLocalISODateFromTimestamp(
  timestamp: ISOTimestamp | null
): ISODateString | null {
  if (!timestamp) return null;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;
  return formatISODateFromDate(date);
}

export function buildInsightSummary(
  dataset: InsightsDataset,
  todayISO: ISODateString,
  rangeDays: InsightRangeDays,
  statusMap?: TaskStatusMap
): InsightSummary {
  const dates = getInsightRangeDates(rangeDays, todayISO);
  const dateSet = new Set(dates);
  const rangeStart = dates[0] ?? todayISO;
  const rangeEnd = dates[dates.length - 1] ?? todayISO;

  const habitIds = new Set(dataset.habits.map((habit) => habit.id));

  const totalTasks = dataset.tasks.length;
  let doneTasks = 0;
  let openTasks = 0;
  let overdueOpenTasks = 0;
  let dueTodayOpenTasks = 0;
  const taskCountsByDay = new Map<ISODateString, number>(
    dates.map((date) => [date, 0])
  );

  for (const task of dataset.tasks) {
    if (isTaskDone(task, statusMap)) {
      doneTasks += 1;
      const completedDate = getLocalISODateFromTimestamp(task.completedAt);
      if (completedDate && dateSet.has(completedDate)) {
        taskCountsByDay.set(
          completedDate,
          (taskCountsByDay.get(completedDate) ?? 0) + 1
        );
      }
    } else {
      openTasks += 1;
      if (task.dueDate && task.dueDate < todayISO) {
        overdueOpenTasks += 1;
      }
      if (task.dueDate === todayISO) {
        dueTodayOpenTasks += 1;
      }
    }
  }

  const taskCompletionsByDay: DailyInsightPoint[] = dates.map((date) => ({
    date,
    count: taskCountsByDay.get(date) ?? 0,
  }));
  const completedTasksInRange = taskCompletionsByDay.reduce(
    (sum, point) => sum + point.count,
    0
  );

  const checkInsByDay = new Map<ISODateString, Set<string>>(
    dates.map((date) => [date, new Set<string>()])
  );
  const habitDatesInRange = new Map<string, Set<ISODateString>>();

  for (const completion of dataset.habitCompletions) {
    if (!habitIds.has(completion.habitId)) continue;
    if (!dateSet.has(completion.date)) continue;

    checkInsByDay.get(completion.date)?.add(completion.habitId);
    const habitDates = habitDatesInRange.get(completion.habitId) ?? new Set();
    habitDates.add(completion.date);
    habitDatesInRange.set(completion.habitId, habitDates);
  }

  const habitCheckInsByDay: DailyInsightPoint[] = dates.map((date) => ({
    date,
    count: checkInsByDay.get(date)?.size ?? 0,
  }));
  const habitCheckInsInRange = habitCheckInsByDay.reduce(
    (sum, point) => sum + point.count,
    0
  );

  const activeHabitRows: HabitInsightRow[] = dataset.habits
    .filter((habit) => !habit.archived)
    .map((habit) => ({
      habit,
      checkInsInRange: habitDatesInRange.get(habit.id)?.size ?? 0,
      currentStreak: calculateCurrentStreak(
        habit,
        dataset.habitCompletions,
        todayISO
      ),
    }))
    .sort((a, b) => {
      if (b.checkInsInRange !== a.checkInsInRange) {
        return b.checkInsInRange - a.checkInsInRange;
      }
      if (b.currentStreak !== a.currentStreak) {
        return b.currentStreak - a.currentStreak;
      }
      return a.habit.name.localeCompare(b.habit.name);
    });

  const priorityCounts = new Map<TaskPriority, number>();
  for (const task of dataset.tasks) {
    if (isTaskDone(task, statusMap)) continue;
    priorityCounts.set(
      task.priority,
      (priorityCounts.get(task.priority) ?? 0) + 1
    );
  }
  const priorityRows: PriorityInsightRow[] = TASK_PRIORITY_ORDER.map(
    (priority) => ({
      priority,
      count: priorityCounts.get(priority) ?? 0,
    })
  );

  const projectIds = new Set(dataset.projects.map((project) => project.id));
  const tasksByProject = new Map<string, Task[]>();
  const unassignedTasks: Task[] = [];

  for (const task of dataset.tasks) {
    if (task.projectId && projectIds.has(task.projectId)) {
      const list = tasksByProject.get(task.projectId) ?? [];
      list.push(task);
      tasksByProject.set(task.projectId, list);
    } else {
      unassignedTasks.push(task);
    }
  }

  const projectRows: ProjectInsightRow[] = dataset.projects
    .filter(
      (project) =>
        project.status !== "archived" ||
        (tasksByProject.get(project.id)?.length ?? 0) > 0
    )
    .sort((a, b) => {
      const aArchived = a.status === "archived" ? 1 : 0;
      const bArchived = b.status === "archived" ? 1 : 0;
      if (aArchived !== bArchived) return aArchived - bArchived;
      return a.name.localeCompare(b.name);
    })
    .map((project) => {
      const progress = calculateProjectProgress(
        tasksByProject.get(project.id) ?? [],
        todayISO,
        statusMap
      );
      return {
        id: project.id,
        name: project.name,
        total: progress.total,
        completed: progress.completed,
        remaining: progress.remaining,
        percentage: progress.percentage,
      };
    });

  if (unassignedTasks.length > 0) {
    const progress = calculateProjectProgress(
      unassignedTasks,
      todayISO,
      statusMap
    );
    projectRows.push({
      id: null,
      name: "",
      total: progress.total,
      completed: progress.completed,
      remaining: progress.remaining,
      percentage: progress.percentage,
    });
  }

  return {
    rangeDays,
    dates,
    rangeStart,
    rangeEnd,
    totalTasks,
    doneTasks,
    openTasks,
    overdueOpenTasks,
    dueTodayOpenTasks,
    completionRate:
      totalTasks === 0 ? null : Math.round((doneTasks / totalTasks) * 100),
    completedTasksInRange,
    taskCompletionsByDay,
    habitCheckInsByDay,
    habitCheckInsInRange,
    activeHabitRows,
    priorityRows,
    projectRows,
    hasActivity:
      dataset.tasks.length > 0 ||
      dataset.projects.length > 0 ||
      dataset.habits.length > 0 ||
      dataset.habitCompletions.length > 0,
  };
}

/**
 * Formats compact chart axis labels: weekday initials for a 7-day range and
 * locale-aware day numbers (Jalali digits in Persian) for a 30-day range.
 */
export function getChartTickLabel(
  isoDate: ISODateString,
  locale: Locale,
  rangeDays: InsightRangeDays,
  weekdayShort: readonly string[]
): string {
  const localDate = toLocalDate(isoDate);
  if (!localDate) return isoDate;

  if (rangeDays === 7) {
    return weekdayShort[localDate.getDay()] ?? "";
  }

  const parsed = parseISODate(isoDate);
  if (!parsed) return isoDate;

  if (locale === "fa") {
    const jalali = gregorianToJalali(parsed.year, parsed.month, parsed.day);
    return formatNumber(jalali.day, locale);
  }

  return formatNumber(parsed.day, locale);
}
