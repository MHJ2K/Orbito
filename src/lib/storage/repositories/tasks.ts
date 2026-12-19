import { getNextOrder } from "@/features/tasks/task-board-logic";
import {
  getLegacyStatusKind,
  isLegacyTaskStatus,
  resolveStatusIdForKind,
} from "@/features/tasks/task-status-logic";
import { getOrbitoDb, type OrbitoDatabase } from "@/lib/storage/db";
import {
  ok,
  runTypedStorageOp,
  StorageOpAbort,
  type StorageResult,
} from "@/lib/storage/errors";
import { ensureTaskStatusScope } from "@/lib/storage/task-status-store";
import { createId } from "@/lib/utils/id";
import { taskSchema } from "@/lib/validation/schemas";
import type { Task, TaskStatus } from "@/types/domain";

export type CreateTaskInput = Omit<
  Task,
  "id" | "createdAt" | "updatedAt" | "completedAt" | "order"
> & {
  completedAt?: string | null;
  order?: number;
};

export type UpdateTaskInput = Partial<
  Omit<Task, "id" | "createdAt" | "updatedAt">
>;

export interface BoardPositionUpdate {
  id: string;
  order: number;
  status?: string;
}

/**
 * Resolves the requested status id inside the target scope. Legacy preset
 * keys and ids from other scopes are mapped to the equivalent stage, which
 * keeps task edits and project moves consistent.
 */
async function resolveStatusForScope(
  db: OrbitoDatabase,
  projectId: string | null,
  requestedStatus: string
): Promise<TaskStatus> {
  const scoped = await ensureTaskStatusScope(db, projectId);
  const direct = scoped.find((status) => status.id === requestedStatus);
  if (direct) return direct;

  if (isLegacyTaskStatus(requestedStatus)) {
    const byKind =
      scoped.find(
        (status) =>
          status.preset === requestedStatus && status.kind === requestedStatus
      ) ?? scoped.find((status) => status.kind === requestedStatus);
    if (byKind) return byKind;
    if (requestedStatus === "done") {
      return (
        scoped.find((status) => status.kind === "done") ??
        scoped[scoped.length - 1]!
      );
    }
    return (
      scoped.find((status) => status.kind === "todo") ??
      scoped.find((status) => status.kind !== "done") ??
      scoped[0]!
    );
  }

  const allStatuses = await db.taskStatuses.toArray();
  const source = allStatuses.find((status) => status.id === requestedStatus);
  const kind = source ? source.kind : "todo";
  const targetId = resolveStatusIdForKind(allStatuses, projectId, kind);
  return scoped.find((status) => status.id === targetId) ?? scoped[0]!;
}

export const tasksRepository = {
  async getAll(): Promise<StorageResult<Task[]>> {
    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      return ok(await db.tasks.orderBy("createdAt").reverse().toArray());
    });
  },

  async getById(id: string): Promise<StorageResult<Task>> {
    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      const task = await db.tasks.get(id);
      if (!task) {
        throw new StorageOpAbort("NOT_FOUND", `Task "${id}" was not found.`);
      }
      return ok(task);
    });
  },

  async getByProject(projectId: string): Promise<StorageResult<Task[]>> {
    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      return ok(await db.tasks.where("projectId").equals(projectId).toArray());
    });
  },

  async create(input: CreateTaskInput): Promise<StorageResult<Task>> {
    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      return db.transaction(
        "rw",
        [db.tasks, db.taskStatuses, db.projects],
        async () => {
          const status = await resolveStatusForScope(
            db,
            input.projectId,
            input.status
          );
          const now = new Date().toISOString();
          const columnTasks = await db.tasks
            .where("status")
            .equals(status.id)
            .toArray();
          const order =
            input.order !== undefined
              ? Math.max(0, Math.floor(input.order))
              : getNextOrder(columnTasks);

          const candidate: Task = {
            id: createId(),
            title: input.title,
            description: input.description,
            status: status.id,
            order,
            priority: input.priority,
            dueDate: input.dueDate,
            scheduledTime: input.scheduledTime,
            projectId: input.projectId,
            tags: input.tags,
            subtasks: input.subtasks,
            recurrence: input.recurrence,
            completedAt:
              status.kind === "done" ? (input.completedAt ?? now) : null,
            createdAt: now,
            updatedAt: now,
          };

          const parsed = taskSchema.safeParse(candidate);
          if (!parsed.success) {
            throw new StorageOpAbort(
              "VALIDATION_ERROR",
              parsed.error.issues[0]?.message ?? "Invalid task data."
            );
          }

          await db.tasks.add(parsed.data);
          return ok(parsed.data);
        }
      );
    });
  },

  async update(
    id: string,
    changes: UpdateTaskInput
  ): Promise<StorageResult<Task>> {
    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      return db.transaction(
        "rw",
        [db.tasks, db.taskStatuses, db.projects],
        async () => {
          const existing = await db.tasks.get(id);
          if (!existing) {
            throw new StorageOpAbort(
              "NOT_FOUND",
              `Task "${id}" was not found.`
            );
          }

          const nextProjectId =
            changes.projectId !== undefined
              ? changes.projectId
              : existing.projectId;
          const requestedStatus =
            changes.status !== undefined ? changes.status : existing.status;
          const nextStatus = await resolveStatusForScope(
            db,
            nextProjectId,
            requestedStatus
          );

          const allStatuses = await db.taskStatuses.toArray();
          const existingStatus = allStatuses.find(
            (status) => status.id === existing.status
          );
          const wasDone =
            (existingStatus?.kind ?? getLegacyStatusKind(existing.status)) ===
            "done";
          const isDone = nextStatus.kind === "done";
          const now = new Date().toISOString();

          let nextCompletedAt: string | null;
          if (isDone) {
            if (changes.completedAt !== undefined) {
              nextCompletedAt = changes.completedAt;
            } else if (wasDone) {
              nextCompletedAt = existing.completedAt ?? now;
            } else {
              nextCompletedAt = now;
            }
          } else {
            nextCompletedAt = null;
          }

          let nextOrder =
            changes.order !== undefined ? changes.order : existing.order;
          if (
            nextStatus.id !== existing.status &&
            changes.order === undefined &&
            (changes.status !== undefined || changes.projectId !== undefined)
          ) {
            const columnTasks = (
              await db.tasks.where("status").equals(nextStatus.id).toArray()
            ).filter((task) => task.id !== existing.id);
            nextOrder = getNextOrder(columnTasks);
          }

          const updated: Task = {
            ...existing,
            ...changes,
            id: existing.id,
            projectId: nextProjectId,
            status: nextStatus.id,
            order: Math.max(0, Math.floor(nextOrder)),
            completedAt: nextCompletedAt,
            createdAt: existing.createdAt,
            updatedAt: now,
          };

          const parsed = taskSchema.safeParse(updated);
          if (!parsed.success) {
            throw new StorageOpAbort(
              "VALIDATION_ERROR",
              parsed.error.issues[0]?.message ?? "Invalid task update."
            );
          }

          await db.tasks.put(parsed.data);
          return ok(parsed.data);
        }
      );
    });
  },

  /**
   * Applies board order and status changes atomically. Recurrence spawning
   * stays in the task-operations layer because it creates new records.
   */
  async applyBoardPositions(
    updates: readonly BoardPositionUpdate[]
  ): Promise<StorageResult<Task[]>> {
    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      return db.transaction(
        "rw",
        [db.tasks, db.taskStatuses, db.projects],
        async () => {
          const now = new Date().toISOString();
          const allStatuses = await db.taskStatuses.toArray();
          const results: Task[] = [];

          for (const update of updates) {
            const existing = await db.tasks.get(update.id);
            if (!existing) {
              throw new StorageOpAbort(
                "NOT_FOUND",
                `Task "${update.id}" was not found.`
              );
            }

            const targetStatusId = update.status ?? existing.status;
            let nextStatus = allStatuses.find(
              (status) => status.id === targetStatusId
            );
            if (!nextStatus) {
              nextStatus = await resolveStatusForScope(
                db,
                existing.projectId,
                targetStatusId
              );
            }

            const existingStatus = allStatuses.find(
              (status) => status.id === existing.status
            );
            const wasDone =
              (existingStatus?.kind ??
                getLegacyStatusKind(existing.status)) === "done";
            const isDone = nextStatus.kind === "done";

            const updated: Task = {
              ...existing,
              status: nextStatus.id,
              order: Math.max(0, Math.floor(update.order)),
              completedAt: isDone
                ? wasDone
                  ? (existing.completedAt ?? now)
                  : now
                : null,
              updatedAt: now,
            };

            const parsed = taskSchema.safeParse(updated);
            if (!parsed.success) {
              throw new StorageOpAbort(
                "VALIDATION_ERROR",
                parsed.error.issues[0]?.message ?? "Invalid task update."
              );
            }

            await db.tasks.put(parsed.data);
            results.push(parsed.data);
          }

          return ok(results);
        }
      );
    });
  },

  async delete(id: string): Promise<StorageResult<void>> {
    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      await db.tasks.delete(id);
      return ok(undefined);
    });
  },

  async restore(task: Task): Promise<StorageResult<Task>> {
    return runTypedStorageOp(async () => {
      const parsed = taskSchema.safeParse(task);
      if (!parsed.success) {
        throw new StorageOpAbort(
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message ?? "Invalid task snapshot."
        );
      }

      const db = getOrbitoDb();
      return db.transaction(
        "rw",
        [db.tasks, db.taskStatuses, db.projects],
        async () => {
          const status = await resolveStatusForScope(
            db,
            parsed.data.projectId,
            parsed.data.status
          );
          const now = new Date().toISOString();
          const restored: Task = {
            ...parsed.data,
            status: status.id,
            completedAt:
              status.kind === "done"
                ? (parsed.data.completedAt ?? now)
                : null,
          };
          await db.tasks.put(restored);
          return ok(restored);
        }
      );
    });
  },
};
