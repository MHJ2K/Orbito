import {
  getStatusKind,
  isTaskDone,
  type TaskStatusMap,
} from "@/features/tasks/task-status-logic";
import { PRIORITY_WEIGHT } from "@/features/tasks/task-logic";
import { getTodayISODate } from "@/lib/dates/format";
import type {
  ISODateString,
  Locale,
  Project,
  ProjectStatus,
  Task,
} from "@/types/domain";

export interface ProjectProgressSummary {
  total: number;
  completed: number;
  inProgress: number;
  remaining: number;
  overdue: number;
  percentage: number;
}

export function calculateProjectProgress(
  tasks: Task[],
  todayISO: ISODateString = getTodayISODate(),
  statusMap?: TaskStatusMap
): ProjectProgressSummary {
  const total = tasks.length;
  if (total === 0) {
    return {
      total: 0,
      completed: 0,
      inProgress: 0,
      remaining: 0,
      overdue: 0,
      percentage: 0,
    };
  }

  let completed = 0;
  let inProgress = 0;
  let overdue = 0;

  for (const task of tasks) {
    const kind = getStatusKind(task.status, statusMap);
    if (kind === "done") {
      completed += 1;
    } else {
      if (kind === "in_progress") {
        inProgress += 1;
      }
      if (task.dueDate && task.dueDate < todayISO) {
        overdue += 1;
      }
    }
  }

  const remaining = total - completed;
  const percentage = Math.round((completed / total) * 100);

  return {
    total,
    completed,
    inProgress,
    remaining,
    overdue,
    percentage,
  };
}

export type ProjectBoardSortBy =
  | "dueDate"
  | "priority"
  | "createdAt"
  | "title";

export interface ProjectBoardSortEntry {
  project: Project;
  tasks: Task[];
}

function getEarliestProjectDueDate(
  project: Project,
  openTasks: readonly Task[]
): ISODateString | null {
  let earliest: ISODateString | null =
    project.deadline !== null ? project.deadline : null;
  for (const task of openTasks) {
    if (task.dueDate === null) continue;
    if (earliest === null || task.dueDate < earliest) {
      earliest = task.dueDate;
    }
  }
  return earliest;
}

function getHighestOpenPriorityWeight(
  openTasks: readonly Task[]
): number | null {
  let highest: number | null = null;
  for (const task of openTasks) {
    const weight = PRIORITY_WEIGHT[task.priority];
    if (highest === null || weight > highest) {
      highest = weight;
    }
  }
  return highest;
}

/**
 * Sorts project sections on the all-projects board using the same sort keys
 * as the task list. "Due date" uses a project's nearest open-task due date or
 * its deadline; "Priority" uses the highest priority among open tasks.
 * Projects with no relevant value always sort last, in either direction.
 */
export function sortProjectBoards(
  entries: readonly ProjectBoardSortEntry[],
  sortBy: ProjectBoardSortBy,
  sortDir: "asc" | "desc",
  locale: Locale = "en",
  statusMap?: TaskStatusMap
): ProjectBoardSortEntry[] {
  const multiplier = sortDir === "asc" ? 1 : -1;
  const nameLocale = locale === "fa" ? "fa-IR" : "en-US";

  const compareByName = (a: Project, b: Project): number => {
    const nameDiff = a.name.localeCompare(b.name, nameLocale);
    if (nameDiff !== 0) return nameDiff;
    return a.id.localeCompare(b.id);
  };

  const entriesWithOpenTasks = entries.map((entry) => ({
    entry,
    openTasks: entry.tasks.filter((task) => !isTaskDone(task, statusMap)),
  }));

  entriesWithOpenTasks.sort((a, b) => {
    const projectA = a.entry.project;
    const projectB = b.entry.project;

    if (sortBy === "dueDate") {
      const dateA = getEarliestProjectDueDate(projectA, a.openTasks);
      const dateB = getEarliestProjectDueDate(projectB, b.openTasks);
      if (dateA === null && dateB === null) return compareByName(projectA, projectB);
      if (dateA === null) return 1;
      if (dateB === null) return -1;
      const diff = dateA.localeCompare(dateB) * multiplier;
      return diff !== 0 ? diff : compareByName(projectA, projectB);
    }

    if (sortBy === "priority") {
      const priorityA = getHighestOpenPriorityWeight(a.openTasks);
      const priorityB = getHighestOpenPriorityWeight(b.openTasks);
      if (priorityA === null && priorityB === null) {
        return compareByName(projectA, projectB);
      }
      if (priorityA === null) return 1;
      if (priorityB === null) return -1;
      const diff = (priorityA - priorityB) * multiplier;
      return diff !== 0 ? diff : compareByName(projectA, projectB);
    }

    if (sortBy === "createdAt") {
      const diff = projectA.createdAt.localeCompare(projectB.createdAt) * multiplier;
      return diff !== 0 ? diff : compareByName(projectA, projectB);
    }

    const titleDiff =
      projectA.name.localeCompare(projectB.name, nameLocale) * multiplier;
    if (titleDiff !== 0) return titleDiff;
    return projectA.id.localeCompare(projectB.id);
  });

  return entriesWithOpenTasks.map((item) => item.entry);
}

export function filterProjects(
  projects: Project[],
  search: string,
  statusFilter: ProjectStatus | "all" | "non_archived"
): Project[] {
  const normalized = search.trim().toLowerCase();

  return projects.filter((project) => {
    if (statusFilter === "non_archived") {
      if (project.status === "archived") return false;
    } else if (statusFilter !== "all" && project.status !== statusFilter) {
      return false;
    }

    if (normalized.length > 0) {
      const nameMatch = project.name.toLowerCase().includes(normalized);
      const descMatch = project.description.toLowerCase().includes(normalized);
      if (!nameMatch && !descMatch) return false;
    }

    return true;
  });
}
