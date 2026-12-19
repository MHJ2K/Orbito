import type { z } from "zod";
import {
  createDefaultStatuses,
  getDefaultStatusId,
  isLegacyTaskStatus,
} from "@/features/tasks/task-status-logic";
import { CURRENT_SCHEMA_VERSION, getOrbitoDb } from "@/lib/storage/db";
import {
  err,
  ok,
  runStorageOp,
  type StorageResult,
} from "@/lib/storage/errors";
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
} from "@/lib/storage/preferences";
import { ensureAllTaskStatusDefaults } from "@/lib/storage/task-status-store";
import {
  legacyOrbitoBackupSchema,
  orbitoBackupSchema,
} from "@/lib/validation/schemas";
import type {
  OrbitoBackup,
  Task,
  TaskStatus,
  UserPreferences,
} from "@/types/domain";

type LegacyOrbitoBackup = z.infer<typeof legacyOrbitoBackupSchema>;

/**
 * Upgrades a schema v1 backup (fixed status union, no order, no status
 * records) into the current dataset shape before validation/import.
 */
function migrateLegacyBackup(legacy: LegacyOrbitoBackup): OrbitoBackup {
  const now = new Date().toISOString();
  const statuses: TaskStatus[] = [
    ...createDefaultStatuses(null, now),
    ...legacy.data.projects.flatMap((project) =>
      createDefaultStatuses(project.id, now)
    ),
  ];

  const columns = new Map<string, Array<Omit<Task, "order">>>();
  for (const legacyTask of legacy.data.tasks) {
    const preset = isLegacyTaskStatus(legacyTask.status)
      ? legacyTask.status
      : "todo";
    const statusId = legacyTask.projectId
      ? getDefaultStatusId(legacyTask.projectId, preset)
      : preset;
    const column = columns.get(statusId) ?? [];
    column.push({
      id: legacyTask.id,
      title: legacyTask.title,
      description: legacyTask.description,
      status: statusId,
      priority: legacyTask.priority,
      dueDate: legacyTask.dueDate,
      scheduledTime: legacyTask.scheduledTime,
      projectId: legacyTask.projectId,
      tags: legacyTask.tags,
      subtasks: legacyTask.subtasks,
      recurrence: legacyTask.recurrence,
      completedAt: legacyTask.completedAt,
      createdAt: legacyTask.createdAt,
      updatedAt: legacyTask.updatedAt,
    });
    columns.set(statusId, column);
  }

  const tasks: Task[] = [];
  for (const column of columns.values()) {
    column.sort((a, b) => {
      const createdDiff = a.createdAt.localeCompare(b.createdAt);
      if (createdDiff !== 0) return createdDiff;
      return a.id.localeCompare(b.id);
    });
    column.forEach((task, index) => {
      tasks.push({ ...task, order: index });
    });
  }

  return {
    app: "orbito",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: legacy.exportedAt,
    preferences: legacy.preferences,
    data: {
      tasks,
      projects: legacy.data.projects,
      taskStatuses: statuses,
      habits: legacy.data.habits,
      habitCompletions: legacy.data.habitCompletions,
      calendarEvents: legacy.data.calendarEvents,
      notes: legacy.data.notes,
      tags: legacy.data.tags,
    },
  };
}

export async function exportOrbitoBackup(
  preferencesOverride?: UserPreferences
): Promise<StorageResult<OrbitoBackup>> {
  return runStorageOp(async () => {
    const db = getOrbitoDb();
    return db.transaction(
      "rw",
      [db.taskStatuses, db.projects, db.tasks, db.habits, db.habitCompletions, db.calendarEvents, db.notes, db.tags],
      async () => {
        await ensureAllTaskStatusDefaults(db);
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
          db.tasks.toArray(),
          db.projects.toArray(),
          db.taskStatuses.toArray(),
          db.habits.toArray(),
          db.habitCompletions.toArray(),
          db.calendarEvents.toArray(),
          db.notes.toArray(),
          db.tags.toArray(),
        ]);

        const preferences = preferencesOverride ?? loadPreferences();

        return {
          app: "orbito" as const,
          schemaVersion: CURRENT_SCHEMA_VERSION,
          exportedAt: new Date().toISOString(),
          preferences,
          data: {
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
    );
  });
}

export function validateOrbitoBackup(
  raw: unknown
): StorageResult<OrbitoBackup> {
  const rawVersion =
    typeof raw === "object" &&
    raw !== null &&
    "schemaVersion" in raw &&
    typeof (raw as { schemaVersion?: unknown }).schemaVersion === "number"
      ? (raw as { schemaVersion: number }).schemaVersion
      : null;

  if (rawVersion !== null && rawVersion > CURRENT_SCHEMA_VERSION) {
    return err(
      "VALIDATION_ERROR",
      `Backup schema version (${rawVersion}) is newer than supported (${CURRENT_SCHEMA_VERSION}).`
    );
  }

  let backup: OrbitoBackup;

  if (rawVersion === 1) {
    const legacyParsed = legacyOrbitoBackupSchema.safeParse(raw);
    if (!legacyParsed.success) {
      const firstIssue = legacyParsed.error.issues[0];
      return err(
        "VALIDATION_ERROR",
        firstIssue
          ? `${firstIssue.path.join(".") || "backup"}: ${firstIssue.message}`
          : "Invalid Orbito backup format."
      );
    }
    backup = migrateLegacyBackup(legacyParsed.data);
  } else {
    const parsed = orbitoBackupSchema.safeParse(raw);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return err(
        "VALIDATION_ERROR",
        firstIssue
          ? `${firstIssue.path.join(".") || "backup"}: ${firstIssue.message}`
          : "Invalid Orbito backup format."
      );
    }
    backup = parsed.data;
  }

  const collections = [
    ["tasks", "task", backup.data.tasks],
    ["projects", "project", backup.data.projects],
    ["taskStatuses", "task status", backup.data.taskStatuses],
    ["habits", "habit", backup.data.habits],
    ["habitCompletions", "habit completion", backup.data.habitCompletions],
    ["calendarEvents", "calendar event", backup.data.calendarEvents],
    ["notes", "note", backup.data.notes],
    ["tags", "tag", backup.data.tags],
  ] as const;

  for (const [collection, label, records] of collections) {
    const seenIds = new Set<string>();
    for (const record of records) {
      if (seenIds.has(record.id)) {
        return err(
          "VALIDATION_ERROR",
          `Duplicate ${label} id "${record.id}" in ${collection}.`
        );
      }
      seenIds.add(record.id);
    }
  }

  return ok(backup);
}

export async function importOrbitoBackup(
  raw: unknown
): Promise<StorageResult<OrbitoBackup>> {
  const validation = validateOrbitoBackup(raw);
  if (!validation.ok) {
    return validation;
  }

  const backup = validation.data;

  const dbResult = await runStorageOp(async () => {
    const db = getOrbitoDb();
    await db.transaction(
      "rw",
      [
        db.tasks,
        db.projects,
        db.taskStatuses,
        db.habits,
        db.habitCompletions,
        db.calendarEvents,
        db.notes,
        db.tags,
      ],
      async () => {
        await Promise.all([
          db.tasks.clear(),
          db.projects.clear(),
          db.taskStatuses.clear(),
          db.habits.clear(),
          db.habitCompletions.clear(),
          db.calendarEvents.clear(),
          db.notes.clear(),
          db.tags.clear(),
        ]);

        if (backup.data.projects.length > 0) {
          await db.projects.bulkAdd(backup.data.projects);
        }
        if (backup.data.taskStatuses.length > 0) {
          await db.taskStatuses.bulkPut(backup.data.taskStatuses);
        }
        // Guarantee workspace and project defaults even for minimal backups.
        await ensureAllTaskStatusDefaults(db);

        if (backup.data.tasks.length > 0) {
          await db.tasks.bulkAdd(backup.data.tasks);
        }
        if (backup.data.habits.length > 0) {
          await db.habits.bulkAdd(backup.data.habits);
        }
        if (backup.data.habitCompletions.length > 0) {
          await db.habitCompletions.bulkAdd(backup.data.habitCompletions);
        }
        if (backup.data.calendarEvents.length > 0) {
          await db.calendarEvents.bulkAdd(backup.data.calendarEvents);
        }
        if (backup.data.notes.length > 0) {
          await db.notes.bulkAdd(backup.data.notes);
        }
        if (backup.data.tags.length > 0) {
          await db.tags.bulkAdd(backup.data.tags);
        }
      }
    );

    savePreferences(backup.preferences);
    return backup;
  });

  return dbResult;
}

export async function resetAllOrbitoData(): Promise<StorageResult<void>> {
  return runStorageOp(async () => {
    const db = getOrbitoDb();
    await db.transaction(
      "rw",
      [
        db.tasks,
        db.projects,
        db.taskStatuses,
        db.habits,
        db.habitCompletions,
        db.calendarEvents,
        db.notes,
        db.tags,
      ],
      async () => {
        await Promise.all([
          db.tasks.clear(),
          db.projects.clear(),
          db.taskStatuses.clear(),
          db.habits.clear(),
          db.habitCompletions.clear(),
          db.calendarEvents.clear(),
          db.notes.clear(),
          db.tags.clear(),
        ]);
      }
    );
    savePreferences(DEFAULT_PREFERENCES);
  });
}
