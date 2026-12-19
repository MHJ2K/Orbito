import Dexie, { type Table } from "dexie";
import {
  createDefaultStatuses,
  getDefaultStatusId,
  isLegacyTaskStatus,
} from "@/features/tasks/task-status-logic";
import type {
  CalendarEvent,
  Habit,
  HabitCompletion,
  Note,
  Project,
  Tag,
  Task,
  TaskStatus,
} from "@/types/domain";

export const ORBITO_DB_NAME = "orbito-local-db";
export const CURRENT_SCHEMA_VERSION = 2;

export class OrbitoDatabase extends Dexie {
  tasks!: Table<Task, string>;
  projects!: Table<Project, string>;
  taskStatuses!: Table<TaskStatus, string>;
  habits!: Table<Habit, string>;
  habitCompletions!: Table<HabitCompletion, string>;
  calendarEvents!: Table<CalendarEvent, string>;
  notes!: Table<Note, string>;
  tags!: Table<Tag, string>;

  constructor() {
    super(ORBITO_DB_NAME);

    this.version(1).stores({
      tasks: "&id, status, priority, dueDate, projectId, createdAt, updatedAt",
      projects: "&id, status, deadline, createdAt, updatedAt",
      habits: "&id, archived, createdAt, updatedAt",
      habitCompletions: "&id, habitId, date, [habitId+date]",
      calendarEvents: "&id, startDate, endDate, createdAt, updatedAt",
      notes: "&id, pinned, projectId, createdAt, updatedAt",
      tags: "&id, &name",
    });

    this.version(CURRENT_SCHEMA_VERSION)
      .stores({
        tasks: "&id, status, priority, dueDate, projectId, createdAt, updatedAt",
        projects: "&id, status, deadline, createdAt, updatedAt",
        taskStatuses: "&id, projectId, order",
        habits: "&id, archived, createdAt, updatedAt",
        habitCompletions: "&id, habitId, date, [habitId+date]",
        calendarEvents: "&id, startDate, endDate, createdAt, updatedAt",
        notes: "&id, pinned, projectId, createdAt, updatedAt",
        tags: "&id, &name",
      })
      .upgrade(async (tx) => {
        // Version 2 introduces project-scoped status columns and manual card
        // ordering. Seed default columns for the workspace and every project,
        // then point legacy project tasks at their project's matching column.
        const now = new Date().toISOString();
        const projectTable = tx.table<Project, string>("projects");
        const taskTable = tx.table<Task, string>("tasks");
        const statusTable = tx.table<TaskStatus, string>("taskStatuses");

        const projects = await projectTable.toArray();
        const defaultStatuses: TaskStatus[] = [
          ...createDefaultStatuses(null, now),
          ...projects.flatMap((project) => createDefaultStatuses(project.id, now)),
        ];
        await statusTable.bulkPut(defaultStatuses);

        const tasks = await taskTable.toArray();
        const columns = new Map<string, Task[]>();

        for (const task of tasks) {
          const legacy = isLegacyTaskStatus(task.status) ? task.status : "todo";
          const statusId = task.projectId
            ? getDefaultStatusId(task.projectId, legacy)
            : legacy;
          const nextTask: Task = {
            ...task,
            status: statusId,
            order: 0,
          };
          const column = columns.get(statusId) ?? [];
          column.push(nextTask);
          columns.set(statusId, column);
        }

        const updatedTasks: Task[] = [];
        for (const columnTasks of columns.values()) {
          columnTasks.sort((a, b) => {
            const createdDiff = a.createdAt.localeCompare(b.createdAt);
            if (createdDiff !== 0) return createdDiff;
            return a.id.localeCompare(b.id);
          });
          columnTasks.forEach((task, index) => {
            updatedTasks.push({ ...task, order: index });
          });
        }

        if (updatedTasks.length > 0) {
          await taskTable.bulkPut(updatedTasks);
        }
      });
  }
}

let dbInstance: OrbitoDatabase | null = null;

export function isIndexedDBAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

export function getOrbitoDb(): OrbitoDatabase {
  if (!isIndexedDBAvailable()) {
    throw new DOMException(
      "IndexedDB is not available in this environment.",
      "InvalidStateError"
    );
  }

  if (!dbInstance) {
    dbInstance = new OrbitoDatabase();
  }
  return dbInstance;
}

export async function checkDatabaseHealth(): Promise<{
  available: boolean;
  schemaVersion: number;
  counts: {
    tasks: number;
    projects: number;
    taskStatuses: number;
    habits: number;
    habitCompletions: number;
    calendarEvents: number;
    notes: number;
    tags: number;
  };
}> {
  const db = getOrbitoDb();
  await db.open();
  const [
    tasks,
    projects,
    taskStatuses,
    habits,
    habitCompletions,
    calendarEvents,
    notes,
    tags,
  ] = await Promise.all([
    db.tasks.count(),
    db.projects.count(),
    db.taskStatuses.count(),
    db.habits.count(),
    db.habitCompletions.count(),
    db.calendarEvents.count(),
    db.notes.count(),
    db.tags.count(),
  ]);

  return {
    available: true,
    schemaVersion: db.verno,
    counts: {
      tasks,
      projects,
      taskStatuses,
      habits,
      habitCompletions,
      calendarEvents,
      notes,
      tags,
    },
  };
}
