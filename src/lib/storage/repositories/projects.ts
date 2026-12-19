import {
  createDefaultStatuses,
  getLegacyStatusKind,
  resolveStatusIdForKind,
} from "@/features/tasks/task-status-logic";
import { getOrbitoDb } from "@/lib/storage/db";
import {
  ok,
  runStorageOp,
  runTypedStorageOp,
  StorageOpAbort,
  type StorageResult,
} from "@/lib/storage/errors";
import { ensureTaskStatusScope } from "@/lib/storage/task-status-store";
import { createId } from "@/lib/utils/id";
import { projectSchema, taskSchema } from "@/lib/validation/schemas";
import type { Project } from "@/types/domain";

export type CreateProjectInput = Omit<
  Project,
  "id" | "createdAt" | "updatedAt"
>;
export type UpdateProjectInput = Partial<
  Omit<Project, "id" | "createdAt" | "updatedAt">
>;

export type DeleteProjectTaskStrategy = "unlink" | "delete_tasks";

export const projectsRepository = {
  async getAll(): Promise<StorageResult<Project[]>> {
    return runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.projects.orderBy("createdAt").reverse().toArray();
    });
  },

  async getById(id: string): Promise<StorageResult<Project>> {
    const dbResult = await runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.projects.get(id);
    });
    if (!dbResult.ok) return dbResult;
    if (!dbResult.data) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: `Project "${id}" was not found.` },
      };
    }
    return ok(dbResult.data);
  },

  async create(input: CreateProjectInput): Promise<StorageResult<Project>> {
    const now = new Date().toISOString();
    const candidate: Project = {
      ...input,
      id: createId(),
      createdAt: now,
      updatedAt: now,
    };

    const parsed = projectSchema.safeParse(candidate);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Invalid project data.",
        },
      };
    }

    return runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.transaction("rw", [db.projects, db.taskStatuses], async () => {
        await db.projects.add(parsed.data);
        await db.taskStatuses.bulkPut(
          createDefaultStatuses(parsed.data.id, now)
        );
        return parsed.data;
      });
    });
  },

  async update(
    id: string,
    changes: UpdateProjectInput
  ): Promise<StorageResult<Project>> {
    const existingResult = await this.getById(id);
    if (!existingResult.ok) return existingResult;

    const existing = existingResult.data;
    const updated: Project = {
      ...existing,
      ...changes,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    const parsed = projectSchema.safeParse(updated);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message:
            parsed.error.issues[0]?.message ?? "Invalid project update.",
        },
      };
    }

    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.projects.put(parsed.data);
      return parsed.data;
    });
  },

  async deleteProject(
    id: string,
    taskStrategy: DeleteProjectTaskStrategy
  ): Promise<StorageResult<void>> {
    return runTypedStorageOp(async () => {
      const db = getOrbitoDb();
      return db.transaction(
        "rw",
        [db.projects, db.tasks, db.notes, db.taskStatuses],
        async () => {
          const linkedNotes = await db.notes
            .where("projectId")
            .equals(id)
            .toArray();
          const now = new Date().toISOString();

          for (const note of linkedNotes) {
            await db.notes.update(note.id, { projectId: null, updatedAt: now });
          }

          const linkedTasks = await db.tasks
            .where("projectId")
            .equals(id)
            .toArray();

          if (taskStrategy === "delete_tasks") {
            await db.tasks.bulkDelete(linkedTasks.map((task) => task.id));
          } else if (linkedTasks.length > 0) {
            // Unlinked tasks keep their semantic stage by moving to the
            // workspace column with the same stage.
            const workspaceStatuses = await ensureTaskStatusScope(db, null);
            const allProjectStatuses = (
              await db.taskStatuses.toArray()
            ).filter((status) => status.projectId === id);
            const projectStatusById = new Map(
              allProjectStatuses.map((status) => [status.id, status])
            );

            const nextOrders = new Map<string, number>();
            for (const status of workspaceStatuses) {
              const columnTasks = await db.tasks
                .where("status")
                .equals(status.id)
                .toArray();
              nextOrders.set(
                status.id,
                columnTasks.reduce(
                  (max, task) => Math.max(max, task.order),
                  -1
                ) + 1
              );
            }

            for (const task of linkedTasks) {
              const sourceStatus = projectStatusById.get(task.status);
              const kind =
                sourceStatus?.kind ?? getLegacyStatusKind(task.status);
              const targetId = resolveStatusIdForKind(
                workspaceStatuses,
                null,
                kind
              );
              const targetStatus =
                workspaceStatuses.find((status) => status.id === targetId) ??
                workspaceStatuses[0]!;
              const order = nextOrders.get(targetStatus.id) ?? 0;
              nextOrders.set(targetStatus.id, order + 1);

              const updated = {
                ...task,
                projectId: null,
                status: targetStatus.id,
                order,
                completedAt:
                  targetStatus.kind === "done"
                    ? (task.completedAt ?? now)
                    : null,
                updatedAt: now,
              };
              const parsedTask = taskSchema.safeParse(updated);
              if (!parsedTask.success) {
                throw new StorageOpAbort(
                  "VALIDATION_ERROR",
                  parsedTask.error.issues[0]?.message ?? "Invalid task update."
                );
              }
              await db.tasks.put(parsedTask.data);
            }
          }

          const projectStatuses = (await db.taskStatuses.toArray())
            .filter((status) => status.projectId === id)
            .map((status) => status.id);
          if (projectStatuses.length > 0) {
            await db.taskStatuses.bulkDelete(projectStatuses);
          }

          await db.projects.delete(id);
          return ok(undefined);
        }
      );
    });
  },
};
