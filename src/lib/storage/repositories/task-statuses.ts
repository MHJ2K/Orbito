import {
  MIN_STATUS_COUNT,
  moveStatusInOrder,
} from "@/features/tasks/task-status-logic";
import { getOrbitoDb, type OrbitoDatabase } from "@/lib/storage/db";
import {
  ensureAllTaskStatusDefaults,
  ensureTaskStatusScope,
  sortTaskStatuses,
} from "@/lib/storage/task-status-store";
import {
  err,
  ok,
  runStorageOp,
  runTypedStorageOp,
  StorageOpAbort,
  type StorageResult,
} from "@/lib/storage/errors";
import { createId } from "@/lib/utils/id";
import { taskSchema, taskStatusSchema } from "@/lib/validation/schemas";
import type {
  AccentColor,
  TaskStatus,
  TaskStatusKind,
} from "@/types/domain";

export interface CreateTaskStatusInput {
  projectId: string | null;
  name: string;
  color: AccentColor;
  kind: TaskStatusKind;
}

export interface UpdateTaskStatusInput {
  name?: string;
  color?: AccentColor;
  kind?: TaskStatusKind;
}

export interface DeleteTaskStatusResult {
  deleted: TaskStatus;
  destination: TaskStatus;
  movedTaskCount: number;
}

function assertUniqueName(
  scoped: readonly TaskStatus[],
  name: string,
  excludeId?: string
): void {
  const normalized = name.trim().toLowerCase();
  const duplicate = scoped.some(
    (status) =>
      status.id !== excludeId && status.name.trim().toLowerCase() === normalized
  );
  if (duplicate) {
    throw new StorageOpAbort(
      "VALIDATION_ERROR",
      "A column with this name already exists."
    );
  }
}

async function reorderInTransaction(
  db: OrbitoDatabase,
  projectId: string | null,
  orderedIds: readonly string[]
): Promise<StorageResult<TaskStatus[]>> {
  const all = await db.taskStatuses.toArray();
  const scoped = sortTaskStatuses(
    all.filter((status) => status.projectId === projectId)
  );
  const currentIds = new Set(scoped.map((status) => status.id));
  if (
    orderedIds.length !== scoped.length ||
    orderedIds.some((id) => !currentIds.has(id)) ||
    new Set(orderedIds).size !== orderedIds.length
  ) {
    return err("VALIDATION_ERROR", "Column order did not match the board.");
  }

  const now = new Date().toISOString();
  const byId = new Map(scoped.map((status) => [status.id, status]));
  const updated: TaskStatus[] = [];
  for (let index = 0; index < orderedIds.length; index += 1) {
    const status = byId.get(orderedIds[index] ?? "");
    if (!status) continue;
    const next: TaskStatus = { ...status, order: index, updatedAt: now };
    await db.taskStatuses.put(next);
    updated.push(next);
  }
  return ok(sortTaskStatuses(updated));
}

export const taskStatusesRepository = {
  async getAll(): Promise<StorageResult<TaskStatus[]>> {
    return runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.transaction(
        "rw",
        [db.taskStatuses, db.projects],
        async () => {
          await ensureAllTaskStatusDefaults(db);
          const statuses = await db.taskStatuses.toArray();
          return sortTaskStatuses(statuses);
        }
      );
    });
  },

  async getByScope(
    projectId: string | null
  ): Promise<StorageResult<TaskStatus[]>> {
    const all = await this.getAll();
    if (!all.ok) return all;
    return ok(
      sortTaskStatuses(
        all.data.filter((status) => status.projectId === projectId)
      )
    );
  },

  async create(
    input: CreateTaskStatusInput
  ): Promise<StorageResult<TaskStatus>> {
    const trimmedName = input.name.trim();
    if (trimmedName.length === 0 || trimmedName.length > 60) {
      return err("VALIDATION_ERROR", "Enter a column name up to 60 characters.");
    }

    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      return db.transaction(
        "rw",
        [db.taskStatuses, db.projects],
        async () => {
          const scoped = await ensureTaskStatusScope(db, input.projectId);
          assertUniqueName(scoped, trimmedName);

          const now = new Date().toISOString();
          if (input.kind === "done") {
            for (const status of scoped) {
              if (status.kind === "done") {
                await db.taskStatuses.put({
                  ...status,
                  kind: "in_progress",
                  updatedAt: now,
                });
              }
            }
          }

          const nextOrder =
            scoped.reduce((max, status) => Math.max(max, status.order), -1) + 1;
          const candidate: TaskStatus = {
            id: createId(),
            projectId: input.projectId,
            preset: null,
            name: trimmedName,
            color: input.color,
            kind: input.kind,
            order: nextOrder,
            createdAt: now,
            updatedAt: now,
          };

          const parsed = taskStatusSchema.safeParse(candidate);
          if (!parsed.success) {
            throw new StorageOpAbort(
              "VALIDATION_ERROR",
              parsed.error.issues[0]?.message ?? "Invalid column data."
            );
          }

          await db.taskStatuses.add(parsed.data);
          return ok(parsed.data);
        }
      );
    });
  },

  async update(
    id: string,
    input: UpdateTaskStatusInput
  ): Promise<StorageResult<TaskStatus>> {
    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      return db.transaction("rw", db.taskStatuses, async () => {
        const existing = await db.taskStatuses.get(id);
        if (!existing) {
          throw new StorageOpAbort(
            "NOT_FOUND",
            `Task status "${id}" was not found.`
          );
        }

        const all = await db.taskStatuses.toArray();
        const scoped = sortTaskStatuses(
          all.filter((status) => status.projectId === existing.projectId)
        );
        const now = new Date().toISOString();

        let nextName = existing.name;
        let nextPreset = existing.preset;

        if (input.name !== undefined) {
          const trimmed = input.name.trim();
          if (trimmed.length === 0 || trimmed.length > 60) {
            throw new StorageOpAbort(
              "VALIDATION_ERROR",
              "Enter a column name up to 60 characters."
            );
          }
          assertUniqueName(scoped, trimmed, existing.id);
          nextName = trimmed;
          if (trimmed !== existing.name) {
            nextPreset = null;
          }
        }

        const nextKind = input.kind ?? existing.kind;
        if (existing.kind === "done" && nextKind !== "done") {
          throw new StorageOpAbort(
            "VALIDATION_ERROR",
            "Mark another column as completed before changing the completed column."
          );
        }

        if (nextKind !== existing.kind) {
          if (existing.preset !== null) {
            nextPreset = null;
          }
          if (nextKind === "done") {
            for (const status of scoped) {
              if (status.id !== existing.id && status.kind === "done") {
                await db.taskStatuses.put({
                  ...status,
                  kind: "in_progress",
                  updatedAt: now,
                });
              }
            }
          }
        }

        const updated: TaskStatus = {
          ...existing,
          name: nextName,
          preset: nextPreset,
          color: input.color ?? existing.color,
          kind: nextKind,
          updatedAt: now,
        };

        const parsed = taskStatusSchema.safeParse(updated);
        if (!parsed.success) {
          throw new StorageOpAbort(
            "VALIDATION_ERROR",
            parsed.error.issues[0]?.message ?? "Invalid column update."
          );
        }

        await db.taskStatuses.put(parsed.data);
        return ok(parsed.data);
      });
    });
  },

  /**
   * Moves a column one slot in the stored order. `direction` is physical
   * (left/right) so callers in RTL mirror the index delta.
   */
  async move(
    id: string,
    delta: -1 | 1
  ): Promise<StorageResult<TaskStatus[]>> {
    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      return db.transaction("rw", db.taskStatuses, async () => {
        const existing = await db.taskStatuses.get(id);
        if (!existing) {
          throw new StorageOpAbort(
            "NOT_FOUND",
            `Task status "${id}" was not found.`
          );
        }

        const all = await db.taskStatuses.toArray();
        const scoped = sortTaskStatuses(
          all.filter((status) => status.projectId === existing.projectId)
        );
        const orderedIds = moveStatusInOrder(scoped, id, delta);
        if (!orderedIds) {
          throw new StorageOpAbort(
            "VALIDATION_ERROR",
            "This column cannot move any further."
          );
        }

        return reorderInTransaction(db, existing.projectId, orderedIds);
      });
    });
  },

  async reorder(
    projectId: string | null,
    orderedIds: readonly string[]
  ): Promise<StorageResult<TaskStatus[]>> {
    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      return db.transaction("rw", db.taskStatuses, async () =>
        reorderInTransaction(db, projectId, orderedIds)
      );
    });
  },

  async deleteAndReassign(
    id: string,
    destinationId: string
  ): Promise<StorageResult<DeleteTaskStatusResult>> {
    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      return db.transaction(
        "rw",
        [db.taskStatuses, db.tasks],
        async () => {
          const all = await db.taskStatuses.toArray();
          const source = all.find((status) => status.id === id);
          if (!source) {
            throw new StorageOpAbort(
              "NOT_FOUND",
              `Task status "${id}" was not found.`
            );
          }

          const scoped = sortTaskStatuses(
            all.filter((status) => status.projectId === source.projectId)
          );
          if (scoped.length <= MIN_STATUS_COUNT) {
            throw new StorageOpAbort(
              "VALIDATION_ERROR",
              "A board needs at least one open column and one completed column."
            );
          }

          const destination = scoped.find(
            (status) => status.id === destinationId && status.id !== source.id
          );
          if (!destination) {
            throw new StorageOpAbort(
              "VALIDATION_ERROR",
              "Choose a destination column for the tasks."
            );
          }

          const now = new Date().toISOString();
          let promotedDestination = destination;
          if (source.kind === "done" && destination.kind !== "done") {
            promotedDestination = {
              ...destination,
              kind: "done",
              updatedAt: now,
            };
            const parsedDestination =
              taskStatusSchema.safeParse(promotedDestination);
            if (!parsedDestination.success) {
              throw new StorageOpAbort(
                "VALIDATION_ERROR",
                parsedDestination.error.issues[0]?.message ??
                  "Invalid column update."
              );
            }
            await db.taskStatuses.put(parsedDestination.data);
          }

          const sourceTasks = await db.tasks
            .where("status")
            .equals(source.id)
            .toArray();
          sourceTasks.sort((a, b) => {
            if (a.order !== b.order) return a.order - b.order;
            return a.createdAt.localeCompare(b.createdAt);
          });

          const destinationTasks = await db.tasks
            .where("status")
            .equals(promotedDestination.id)
            .toArray();
          let nextOrder =
            destinationTasks.reduce(
              (max, task) => Math.max(max, task.order),
              -1
            ) + 1;

          for (const task of sourceTasks) {
            const updatedTask = {
              ...task,
              status: promotedDestination.id,
              order: nextOrder,
              completedAt:
                promotedDestination.kind === "done"
                  ? source.kind === "done"
                    ? (task.completedAt ?? now)
                    : now
                  : null,
              updatedAt: now,
            };
            nextOrder += 1;

            const parsedTask = taskSchema.safeParse(updatedTask);
            if (!parsedTask.success) {
              throw new StorageOpAbort(
                "VALIDATION_ERROR",
                parsedTask.error.issues[0]?.message ?? "Invalid task update."
              );
            }
            await db.tasks.put(parsedTask.data);
          }

          await db.taskStatuses.delete(source.id);

          return ok({
            deleted: source,
            destination: promotedDestination,
            movedTaskCount: sourceTasks.length,
          });
        }
      );
    });
  },
};
