import { beforeEach, describe, expect, it } from "vitest";
import { getDefaultStatusId } from "@/features/tasks/task-status-logic";
import {
  exportOrbitoBackup,
  importOrbitoBackup,
  resetAllOrbitoData,
  validateOrbitoBackup,
} from "@/lib/storage/backup";
import type { StorageResult } from "@/lib/storage/errors";
import { projectsRepository } from "@/lib/storage/repositories/projects";
import { taskStatusesRepository } from "@/lib/storage/repositories/task-statuses";
import { tasksRepository } from "@/lib/storage/repositories/tasks";

function unwrap<T>(result: StorageResult<T>): T {
  if (!result.ok) {
    throw new Error(`${result.error.code}: ${result.error.message}`);
  }
  return result.data;
}

async function createProject(name: string) {
  return unwrap(
    await projectsRepository.create({
      name,
      description: "",
      color: "teal",
      icon: "folder",
      status: "active",
      startDate: "2026-12-01",
      deadline: null,
    })
  );
}

async function createTask(input: {
  title: string;
  status: string;
  projectId: string | null;
  order?: number;
}) {
  return unwrap(
    await tasksRepository.create({
      title: input.title,
      description: "",
      status: input.status,
      priority: "medium",
      dueDate: null,
      scheduledTime: null,
      projectId: input.projectId,
      tags: [],
      subtasks: [],
      recurrence: null,
      order: input.order,
    })
  );
}

describe("Task status storage and migration", () => {
  beforeEach(async () => {
    await resetAllOrbitoData();
  });

  it("seeds workspace defaults once on first read", async () => {
    const first = unwrap(await taskStatusesRepository.getAll());
    expect(
      first
        .filter((status) => status.projectId === null)
        .map((status) => status.id)
    ).toEqual(["todo", "in_progress", "done"]);

    const second = unwrap(await taskStatusesRepository.getAll());
    expect(second.filter((status) => status.projectId === null)).toHaveLength(
      3
    );
    expect(unwrap(await taskStatusesRepository.getByScope(null))).toHaveLength(3);
  });

  it("seeds default columns for a new project and manages custom columns", async () => {
    const project = await createProject("Launch");
    const defaults = unwrap(
      await taskStatusesRepository.getByScope(project.id)
    );
    expect(defaults.map((status) => status.preset)).toEqual([
      "todo",
      "in_progress",
      "done",
    ]);
    expect(defaults.map((status) => status.kind)).toEqual([
      "todo",
      "in_progress",
      "done",
    ]);

    const review = unwrap(
      await taskStatusesRepository.create({
        projectId: project.id,
        name: "Review",
        color: "violet",
        kind: "in_progress",
      })
    );
    expect(review.preset).toBeNull();
    expect(review.order).toBe(3);

    const duplicate = await taskStatusesRepository.create({
      projectId: project.id,
      name: " review ",
      color: "amber",
      kind: "in_progress",
    });
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) {
      expect(duplicate.error.code).toBe("VALIDATION_ERROR");
    }

    // Creating a completed column demotes the previous completed column.
    const published = unwrap(
      await taskStatusesRepository.create({
        projectId: project.id,
        name: "Published",
        color: "emerald",
        kind: "done",
      })
    );
    const afterDone = unwrap(
      await taskStatusesRepository.getByScope(project.id)
    );
    expect(
      afterDone.filter((status) => status.kind === "done").map((s) => s.id)
    ).toEqual([published.id]);
    expect(
      afterDone.find((status) => status.id === `${project.id}:done`)?.kind
    ).toBe("in_progress");

    const renamed = unwrap(
      await taskStatusesRepository.update(review.id, {
        name: "QA",
        color: "rose",
      })
    );
    expect(renamed.name).toBe("QA");
    expect(renamed.color).toBe("rose");

    // Renaming a preset column clears its preset so the custom name sticks.
    const backlog = unwrap(
      await taskStatusesRepository.update(`${project.id}:todo`, {
        name: "Backlog",
      })
    );
    expect(backlog.preset).toBeNull();
    expect(backlog.name).toBe("Backlog");

    // Editing only the colour of a preset keeps its localized label.
    const recoloured = unwrap(
      await taskStatusesRepository.update(`${project.id}:in_progress`, {
        color: "amber",
      })
    );
    expect(recoloured.preset).toBe("in_progress");

    // The completed column cannot be demoted directly.
    const demoteDone = await taskStatusesRepository.update(published.id, {
      kind: "todo",
    });
    expect(demoteDone.ok).toBe(false);

    const moved = unwrap(
      await taskStatusesRepository.move(backlog.id, 1)
    );
    expect(moved.map((status) => status.order)).toEqual([0, 1, 2, 3, 4]);
    expect(moved[0]?.id).toBe(`${project.id}:in_progress`);
    expect(moved[1]?.id).toBe(backlog.id);
  });

  it("moves tasks safely when deleting a column and guards the last two columns", async () => {
    const project = await createProject("Launch");
    const taskInProgress = await createTask({
      title: "Build board",
      status: "in_progress",
      projectId: project.id,
    });
    const taskDone = await createTask({
      title: "Ship board",
      status: "done",
      projectId: project.id,
    });

    // Legacy status keys are normalised to the project's columns.
    expect(taskInProgress.status).toBe(`${project.id}:in_progress`);
    expect(taskDone.status).toBe(`${project.id}:done`);
    expect(taskDone.completedAt).not.toBeNull();

    const review = unwrap(
      await taskStatusesRepository.create({
        projectId: project.id,
        name: "Review",
        color: "violet",
        kind: "in_progress",
      })
    );

    const movedToReview = unwrap(
      await taskStatusesRepository.deleteAndReassign(
        `${project.id}:in_progress`,
        review.id
      )
    );
    expect(movedToReview.movedTaskCount).toBe(1);
    expect(movedToReview.destination.id).toBe(review.id);

    const movedTask = unwrap(await tasksRepository.getById(taskInProgress.id));
    expect(movedTask.status).toBe(review.id);
    expect(movedTask.completedAt).toBeNull();

    // Deleting the completed column promotes the chosen destination.
    const deletedDone = unwrap(
      await taskStatusesRepository.deleteAndReassign(
        `${project.id}:done`,
        review.id
      )
    );
    expect(deletedDone.destination.kind).toBe("done");
    expect(deletedDone.movedTaskCount).toBe(1);

    const remaining = unwrap(
      await taskStatusesRepository.getByScope(project.id)
    );
    expect(remaining).toHaveLength(2);
    const promoted = remaining.find((status) => status.id === review.id);
    expect(promoted?.kind).toBe("done");
    const movedDoneTask = unwrap(await tasksRepository.getById(taskDone.id));
    expect(movedDoneTask.status).toBe(review.id);
    expect(movedDoneTask.completedAt).not.toBeNull();

    // With only two columns left, deletion is blocked.
    const blocked = await taskStatusesRepository.deleteAndReassign(
      `${project.id}:todo`,
      review.id
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("remaps statuses by stage when changing projects or unlinking on project delete", async () => {
    const first = await createProject("First");
    const second = await createProject("Second");
    const published = unwrap(
      await taskStatusesRepository.create({
        projectId: second.id,
        name: "Published",
        color: "emerald",
        kind: "done",
      })
    );

    const task = await createTask({
      title: "Move me",
      status: "done",
      projectId: first.id,
    });
    expect(task.status).toBe(`${first.id}:done`);

    const reassigned = unwrap(
      await tasksRepository.update(task.id, { projectId: second.id })
    );
    expect(reassigned.status).toBe(published.id);
    expect(reassigned.completedAt).not.toBeNull();

    const result = unwrap(
      await projectsRepository.deleteProject(second.id, "unlink")
    );
    expect(result).toBeUndefined();

    const unlinked = unwrap(await tasksRepository.getById(task.id));
    expect(unlinked.projectId).toBeNull();
    expect(unlinked.status).toBe("done");
    expect(unlinked.completedAt).not.toBeNull();

    const remainingProjectStatuses = unwrap(
      await taskStatusesRepository.getAll()
    ).filter((status) => status.projectId === second.id);
    expect(remainingProjectStatuses).toHaveLength(0);
  });

  it("persists board order and status changes atomically", async () => {
    const project = await createProject("Launch");
    const a = await createTask({
      title: "A",
      status: getDefaultStatusId(project.id, "todo"),
      projectId: project.id,
      order: 0,
    });
    const b = await createTask({
      title: "B",
      status: getDefaultStatusId(project.id, "todo"),
      projectId: project.id,
      order: 1,
    });
    const doneStatusId = getDefaultStatusId(project.id, "done");

    const updated = unwrap(
      await tasksRepository.applyBoardPositions([
        { id: b.id, status: getDefaultStatusId(project.id, "todo"), order: 0 },
        { id: a.id, status: doneStatusId, order: 0 },
      ])
    );
    const updatedA = updated.find((task) => task.id === a.id);
    const updatedB = updated.find((task) => task.id === b.id);
    expect(updatedB?.order).toBe(0);
    expect(updatedB?.status).toBe(getDefaultStatusId(project.id, "todo"));
    expect(updatedA?.status).toBe(doneStatusId);
    expect(updatedA?.completedAt).not.toBeNull();
  });

  it("migrates schema v1 backups and exports statuses in v2 backups", async () => {
    const timestamp = "2026-12-18T09:30:00.000Z";
    const legacyBackup = {
      app: "orbito",
      schemaVersion: 1,
      exportedAt: timestamp,
      preferences: {
        locale: "en",
        theme: "light",
        sidebarCollapsed: false,
        dashboardLayout: [],
      },
      data: {
        tasks: [
          {
            id: "legacy-task",
            title: "Legacy task",
            description: "",
            status: "done",
            priority: "high",
            dueDate: null,
            scheduledTime: null,
            projectId: "legacy-project",
            tags: [],
            subtasks: [],
            recurrence: null,
            completedAt: timestamp,
            createdAt: timestamp,
            updatedAt: timestamp,
          },
        ],
        projects: [
          {
            id: "legacy-project",
            name: "Legacy project",
            description: "",
            color: "teal",
            icon: "folder",
            status: "active",
            startDate: "2026-12-01",
            deadline: null,
            createdAt: timestamp,
            updatedAt: timestamp,
          },
        ],
        habits: [],
        habitCompletions: [],
        calendarEvents: [],
        notes: [],
        tags: [],
      },
    };

    const validated = unwrap(validateOrbitoBackup(legacyBackup));
    expect(validated.schemaVersion).toBe(2);
    const migratedTask = validated.data.tasks[0];
    expect(migratedTask?.status).toBe("legacy-project:done");
    expect(migratedTask?.order).toBe(0);
    expect(
      validated.data.taskStatuses.some(
        (status) => status.id === "legacy-project:done" && status.kind === "done"
      )
    ).toBe(true);

    unwrap(await importOrbitoBackup(legacyBackup));
    const importedTask = unwrap(await tasksRepository.getById("legacy-task"));
    expect(importedTask.status).toBe("legacy-project:done");
    const projectStatuses = unwrap(
      await taskStatusesRepository.getByScope("legacy-project")
    );
    expect(projectStatuses).toHaveLength(3);

    // Exported backups carry the status table and current schema version.
    unwrap(
      await taskStatusesRepository.create({
        projectId: "legacy-project",
        name: "Review",
        color: "violet",
        kind: "in_progress",
      })
    );
    const exported = unwrap(await exportOrbitoBackup());
    expect(exported.schemaVersion).toBe(2);
    expect(
      exported.data.taskStatuses.some(
        (status) =>
          status.projectId === "legacy-project" && status.name === "Review"
      )
    ).toBe(true);

    // Re-importing after a reset restores tasks and custom columns.
    await resetAllOrbitoData();
    unwrap(await importOrbitoBackup(exported));
    const restored = unwrap(
      await taskStatusesRepository.getByScope("legacy-project")
    );
    expect(restored.map((status) => status.name)).toContain("Review");
    const restoredTask = unwrap(await tasksRepository.getById("legacy-task"));
    expect(restoredTask.status).toBe("legacy-project:done");
  });
});
