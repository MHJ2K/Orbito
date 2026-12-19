import { beforeEach, describe, expect, it } from "vitest";
import {
  exportOrbitoBackup,
  importOrbitoBackup,
  resetAllOrbitoData,
  validateOrbitoBackup,
} from "@/lib/storage/backup";
import { checkDatabaseHealth } from "@/lib/storage/db";
import { habitsRepository } from "@/lib/storage/repositories/habits";
import { notesRepository } from "@/lib/storage/repositories/notes";
import { projectsRepository } from "@/lib/storage/repositories/projects";
import { tasksRepository } from "@/lib/storage/repositories/tasks";

describe("Local IndexedDB storage layer", () => {
  beforeEach(async () => {
    await resetAllOrbitoData();
  });

  it("performs task CRUD and persists records", async () => {
    const created = await tasksRepository.create({
      title: "Review architecture",
      description: "Check Phase 1 storage layer",
      status: "todo",
      priority: "high",
      dueDate: "2026-12-20",
      scheduledTime: "10:00",
      projectId: null,
      tags: ["engineering"],
      subtasks: [{ id: "sub-1", title: "Run tests", completed: false }],
      recurrence: null,
    });

    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const fetched = await tasksRepository.getById(created.data.id);
    expect(fetched.ok).toBe(true);
    if (!fetched.ok) return;
    expect(fetched.data.title).toBe("Review architecture");
    expect(fetched.data.completedAt).toBeNull();

    const completed = await tasksRepository.update(created.data.id, {
      status: "done",
    });
    expect(completed.ok).toBe(true);
    if (!completed.ok) return;
    expect(completed.data.completedAt).not.toBeNull();

    const health = await checkDatabaseHealth();
    expect(health.counts.tasks).toBe(1);
  });

  it("unlinks tasks safely when deleting a project with unlink strategy", async () => {
    const project = await projectsRepository.create({
      name: "Orbito Core",
      description: "Main build",
      color: "indigo",
      icon: "folder",
      status: "active",
      startDate: "2026-12-01",
      deadline: "2026-12-31",
    });
    expect(project.ok).toBe(true);
    if (!project.ok) return;

    const task = await tasksRepository.create({
      title: "Keep me after project delete",
      description: "",
      status: "todo",
      priority: "medium",
      dueDate: null,
      scheduledTime: null,
      projectId: project.data.id,
      tags: [],
      subtasks: [],
      recurrence: null,
    });
    expect(task.ok).toBe(true);
    if (!task.ok) return;

    const deleted = await projectsRepository.deleteProject(
      project.data.id,
      "unlink"
    );
    expect(deleted.ok).toBe(true);

    const remainingTask = await tasksRepository.getById(task.data.id);
    expect(remainingTask.ok).toBe(true);
    if (remainingTask.ok) {
      expect(remainingTask.data.projectId).toBeNull();
    }
  });

  it("prevents duplicate habit completions for the same day", async () => {
    const habit = await habitsRepository.create({
      name: "Read 20 pages",
      description: "",
      icon: "book",
      color: "teal",
      frequency: { type: "daily" },
      archived: false,
    });
    expect(habit.ok).toBe(true);
    if (!habit.ok) return;

    const firstToggle = await habitsRepository.toggleCompletion(
      habit.data.id,
      "2026-12-18"
    );
    expect(firstToggle.ok).toBe(true);
    if (firstToggle.ok) {
      expect(firstToggle.data.completed).toBe(true);
    }

    const completionsAfterOne = await habitsRepository.getAllCompletions();
    expect(completionsAfterOne.ok).toBe(true);
    if (completionsAfterOne.ok) {
      expect(completionsAfterOne.data).toHaveLength(1);
    }

    const secondToggle = await habitsRepository.toggleCompletion(
      habit.data.id,
      "2026-12-18"
    );
    expect(secondToggle.ok).toBe(true);
    if (secondToggle.ok) {
      expect(secondToggle.data.completed).toBe(false);
    }

    const completionsAfterUndo = await habitsRepository.getAllCompletions();
    expect(completionsAfterUndo.ok).toBe(true);
    if (completionsAfterUndo.ok) {
      expect(completionsAfterUndo.data).toHaveLength(0);
    }
  });

  it("exports, validates, and restores backups atomically", async () => {
    await tasksRepository.create({
      title: "Backup item",
      description: "",
      status: "todo",
      priority: "low",
      dueDate: null,
      scheduledTime: null,
      projectId: null,
      tags: [],
      subtasks: [],
      recurrence: null,
    });

    const exported = await exportOrbitoBackup();
    expect(exported.ok).toBe(true);
    if (!exported.ok) return;

    await resetAllOrbitoData();
    const emptyHealth = await checkDatabaseHealth();
    expect(emptyHealth.counts.tasks).toBe(0);

    const invalid = validateOrbitoBackup({ app: "other", schemaVersion: 1 });
    expect(invalid.ok).toBe(false);

    const imported = await importOrbitoBackup(exported.data);
    expect(imported.ok).toBe(true);

    const restoredHealth = await checkDatabaseHealth();
    expect(restoredHealth.counts.tasks).toBe(1);
  });

  it("restores a deleted note snapshot with its original identifiers and timestamps", async () => {
    const created = await notesRepository.create({
      title: "Meeting notes",
      content: "Discuss Phase 5",
      pinned: true,
      tags: ["work"],
      projectId: null,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const snapshot = created.data;
    const deleted = await notesRepository.delete(snapshot.id);
    expect(deleted.ok).toBe(true);

    const missing = await notesRepository.getById(snapshot.id);
    expect(missing.ok).toBe(false);

    const restored = await notesRepository.restore(snapshot);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    expect(restored.data).toEqual(snapshot);

    const fetched = await notesRepository.getById(snapshot.id);
    expect(fetched.ok).toBe(true);
    if (fetched.ok) {
      expect(fetched.data.updatedAt).toBe(snapshot.updatedAt);
      expect(fetched.data.createdAt).toBe(snapshot.createdAt);
    }

    const invalid = await notesRepository.restore({
      ...snapshot,
      tags: Array.from({ length: 21 }, (_, index) => `tag-${index}`),
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("removes a habit's completions transactionally when the habit is deleted", async () => {
    const habit = await habitsRepository.create({
      name: "Hydrate",
      description: "",
      icon: "droplet",
      color: "teal",
      frequency: { type: "daily" },
      archived: false,
    });
    expect(habit.ok).toBe(true);
    if (!habit.ok) return;

    await habitsRepository.toggleCompletion(habit.data.id, "2026-12-18");
    await habitsRepository.toggleCompletion(habit.data.id, "2026-12-17");

    const deleted = await habitsRepository.delete(habit.data.id);
    expect(deleted.ok).toBe(true);

    const completions = await habitsRepository.getAllCompletions();
    expect(completions.ok).toBe(true);
    if (completions.ok) {
      expect(completions.data).toHaveLength(0);
    }

    const habits = await habitsRepository.getAll();
    expect(habits.ok).toBe(true);
    if (habits.ok) {
      expect(habits.data).toHaveLength(0);
    }
  });
});
