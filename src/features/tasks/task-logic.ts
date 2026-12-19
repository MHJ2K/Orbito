import { addDays, addMonths, addWeeks } from "date-fns";
import {
  formatISODateFromDate,
  getTodayISODate,
  toLocalDate,
} from "@/lib/dates/format";
import {
  getStatusKind,
  isTaskDone,
  type TaskStatusMap,
} from "@/features/tasks/task-status-logic";
import type {
  ISODateString,
  Locale,
  RecurrenceRule,
  Task,
  TaskPriority,
} from "@/types/domain";

export type TaskViewMode = "list" | "board" | "calendar";
export type TaskDueFilter = "all" | "overdue" | "today" | "upcoming" | "no_date";
export type TaskSortBy = "dueDate" | "priority" | "createdAt" | "title";
export type SortDirection = "asc" | "desc";

export interface TaskFilterState {
  search: string;
  /**
   * A status id, or a semantic stage (`todo` / `in_progress` / `done`) when
   * filtering across every project on the aggregate board.
   */
  status: string;
  priority: TaskPriority | "all";
  projectId: string | "all" | "unassigned";
  due: TaskDueFilter;
  tag: string | "all";
}

export const DEFAULT_TASK_FILTERS: TaskFilterState = {
  search: "",
  status: "all",
  priority: "all",
  projectId: "all",
  due: "all",
  tag: "all",
};

export const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export function isTaskOverdue(
  task: Pick<Task, "status" | "dueDate">,
  todayISO: ISODateString = getTodayISODate(),
  statusMap?: TaskStatusMap
): boolean {
  if (isTaskDone(task, statusMap) || !task.dueDate) {
    return false;
  }
  return task.dueDate < todayISO;
}

export function calculateNextRecurrenceDate(
  baseDateISO: ISODateString | null,
  rule: RecurrenceRule,
  todayISO: ISODateString = getTodayISODate()
): ISODateString {
  const anchorISO = baseDateISO ?? todayISO;
  const anchor = toLocalDate(anchorISO) ?? new Date();
  const interval = Math.max(1, rule.interval);

  if (rule.frequency === "daily") {
    return formatISODateFromDate(addDays(anchor, interval));
  }

  if (rule.frequency === "weekly") {
    return formatISODateFromDate(addWeeks(anchor, interval));
  }

  if (rule.frequency === "monthly") {
    return formatISODateFromDate(addMonths(anchor, interval));
  }

  // "weekdays": find the next selected weekday strictly after anchor date
  const selected = new Set(
    rule.weekdays && rule.weekdays.length > 0
      ? rule.weekdays
      : [anchor.getDay()]
  );

  for (let offset = 1; offset <= 14; offset += 1) {
    const candidate = addDays(anchor, offset);
    if (selected.has(candidate.getDay())) {
      return formatISODateFromDate(candidate);
    }
  }

  return formatISODateFromDate(addDays(anchor, 1));
}

export function filterTasks(
  tasks: Task[],
  filters: TaskFilterState,
  todayISO: ISODateString = getTodayISODate(),
  statusMap?: TaskStatusMap
): Task[] {
  const normalizedSearch = filters.search.trim().toLowerCase();

  return tasks.filter((task) => {
    if (filters.status !== "all") {
      if (filters.projectId === "all") {
        if (getStatusKind(task.status, statusMap) !== filters.status) {
          return false;
        }
      } else if (task.status !== filters.status) {
        return false;
      }
    }

    if (filters.priority !== "all" && task.priority !== filters.priority) {
      return false;
    }

    if (filters.projectId === "unassigned") {
      if (task.projectId !== null) return false;
    } else if (
      filters.projectId !== "all" &&
      task.projectId !== filters.projectId
    ) {
      return false;
    }

    if (filters.tag !== "all" && !task.tags.includes(filters.tag)) {
      return false;
    }

    if (filters.due === "overdue") {
      if (!isTaskOverdue(task, todayISO, statusMap)) return false;
    } else if (filters.due === "today") {
      if (task.dueDate !== todayISO) return false;
    } else if (filters.due === "upcoming") {
      if (!task.dueDate || task.dueDate <= todayISO) return false;
    } else if (filters.due === "no_date") {
      if (task.dueDate !== null) return false;
    }

    if (normalizedSearch.length > 0) {
      const matchesTitle = task.title.toLowerCase().includes(normalizedSearch);
      const matchesDescription = task.description
        .toLowerCase()
        .includes(normalizedSearch);
      const matchesTag = task.tags.some((tag) =>
        tag.toLowerCase().includes(normalizedSearch)
      );
      if (!matchesTitle && !matchesDescription && !matchesTag) {
        return false;
      }
    }

    return true;
  });
}

export function sortTasks(
  tasks: Task[],
  sortBy: TaskSortBy,
  sortDir: SortDirection,
  locale: Locale = "en"
): Task[] {
  const multiplier = sortDir === "asc" ? 1 : -1;
  const copy = [...tasks];

  copy.sort((a, b) => {
    if (sortBy === "dueDate") {
      if (a.dueDate === null && b.dueDate === null) return 0;
      if (a.dueDate === null) return 1;
      if (b.dueDate === null) return -1;
      return a.dueDate.localeCompare(b.dueDate) * multiplier;
    }

    if (sortBy === "priority") {
      return (PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]) * multiplier;
    }

    if (sortBy === "title") {
      return (
        a.title.localeCompare(b.title, locale === "fa" ? "fa-IR" : "en-US") *
        multiplier
      );
    }

    return a.createdAt.localeCompare(b.createdAt) * multiplier;
  });

  return copy;
}

export interface TaskScheduleGroups {
  overdue: Task[];
  today: Task[];
  upcoming: Array<{ date: ISODateString; tasks: Task[] }>;
  unscheduled: Task[];
  completed: Task[];
}

export function groupTasksForSchedule(
  tasks: Task[],
  todayISO: ISODateString = getTodayISODate(),
  statusMap?: TaskStatusMap
): TaskScheduleGroups {
  const overdue: Task[] = [];
  const today: Task[] = [];
  const upcomingMap = new Map<ISODateString, Task[]>();
  const unscheduled: Task[] = [];
  const completed: Task[] = [];

  for (const task of tasks) {
    if (isTaskDone(task, statusMap)) {
      completed.push(task);
      continue;
    }

    if (!task.dueDate) {
      unscheduled.push(task);
      continue;
    }

    if (task.dueDate < todayISO) {
      overdue.push(task);
    } else if (task.dueDate === todayISO) {
      today.push(task);
    } else {
      const bucket = upcomingMap.get(task.dueDate) ?? [];
      bucket.push(task);
      upcomingMap.set(task.dueDate, bucket);
    }
  }

  const upcoming = Array.from(upcomingMap.entries())
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, groupTasks]) => ({ date, tasks: groupTasks }));

  return {
    overdue,
    today,
    upcoming,
    unscheduled,
    completed,
  };
}

export function getSubtaskCompletionStats(task: Pick<Task, "subtasks">): {
  total: number;
  completed: number;
} {
  const total = task.subtasks.length;
  const completed = task.subtasks.filter((s) => s.completed).length;
  return { total, completed };
}
