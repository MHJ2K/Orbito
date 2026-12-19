import Dexie from "dexie";
import { describe, expect, it, vi } from "vitest";
import type { StorageResult } from "@/lib/storage/errors";

function unwrap<T>(result: StorageResult<T>): T {
  if (!result.ok) {
    throw new Error(`${result.error.code}: ${result.error.message}`);
  }
  return result.data;
}

const LEGACY_STORES = {
  tasks: "&id, status, priority, dueDate, projectId, createdAt, updatedAt",
  projects: "&id, status, deadline, createdAt, updatedAt",
  habits: "&id, archived, createdAt, updatedAt",
  habitCompletions: "&id, habitId, date, [habitId+date]",
  calendarEvents: "&id, startDate, endDate, createdAt, updatedAt",
  notes: "&id, pinned, projectId, createdAt, updatedAt",
  tags: "&id, &name",
};

describe("IndexedDB schema upgrade", () => {
  it("migrates v1 projects and tasks into project-scoped status columns and order", async () => {
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase("orbito-local-db");
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
    });
    vi.resetModules();

    const now = "2026-12-18T10:00:00.000Z";
    const legacy = new Dexie("orbito-local-db");
    legacy.version(1).stores(LEGACY_STORES);
    await legacy.open();
    await legacy.table("projects").put({
      id: "p-legacy",
      name: "Legacy project",
      description: "",
      color: "teal",
      icon: "folder",
      status: "active",
      startDate: "2026-12-01",
      deadline: null,
      createdAt: now,
      updatedAt: now,
    });

    const legacyTask = (
      id: string,
      status: string,
      projectId: string | null,
      createdAt: string
    ) => ({
      id,
      title: id,
      description: "",
      status,
      priority: "medium",
      dueDate: null,
      scheduledTime: null,
      projectId,
      tags: [],
      subtasks: [],
      recurrence: null,
      completedAt: status === "done" ? now : null,
      createdAt,
      updatedAt: now,
    });

    await legacy.table("tasks").bulkPut([
      legacyTask("t-old-done", "done", "p-legacy", "2026-12-01T10:00:00.000Z"),
      legacyTask("t-new-done", "done", "p-legacy", "2026-12-02T10:00:00.000Z"),
      legacyTask("t-project-todo", "todo", "p-legacy", "2026-12-03T10:00:00.000Z"),
      legacyTask("t-inbox", "in_progress", null, "2026-12-04T10:00:00.000Z"),
    ]);
    legacy.close();

    const [{ tasksRepository }, { taskStatusesRepository }, { checkDatabaseHealth }] =
      await Promise.all([
        import("@/lib/storage/repositories/tasks"),
        import("@/lib/storage/repositories/task-statuses"),
        import("@/lib/storage/db"),
      ]);

    const health = await checkDatabaseHealth();
    expect(health.schemaVersion).toBe(2);

    const tasks = unwrap(await tasksRepository.getAll());
    const byId = new Map(tasks.map((task) => [task.id, task]));
    expect(byId.get("t-old-done")?.status).toBe("p-legacy:done");
    expect(byId.get("t-old-done")?.order).toBe(0);
    expect(byId.get("t-new-done")?.status).toBe("p-legacy:done");
    expect(byId.get("t-new-done")?.order).toBe(1);
    expect(byId.get("t-project-todo")?.status).toBe("p-legacy:todo");
    expect(byId.get("t-project-todo")?.order).toBe(0);
    expect(byId.get("t-inbox")?.status).toBe("in_progress");
    expect(byId.get("t-inbox")?.projectId).toBeNull();

    const projectStatuses = unwrap(
      await taskStatusesRepository.getByScope("p-legacy")
    );
    expect(projectStatuses.map((status) => status.preset)).toEqual([
      "todo",
      "in_progress",
      "done",
    ]);
    const workspaceStatuses = unwrap(
      await taskStatusesRepository.getByScope(null)
    );
    expect(workspaceStatuses.map((status) => status.id)).toEqual([
      "todo",
      "in_progress",
      "done",
    ]);
  });
});
