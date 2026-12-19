import { describe, expect, it } from "vitest";
import {
  calculateProjectProgress,
  filterProjects,
  sortProjectBoards,
  type ProjectBoardSortEntry,
} from "@/features/projects/project-logic";
import type { Project, Task, TaskStatus } from "@/types/domain";

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: "t-1",
    title: "Task",
    description: "",
    status: "todo",
    order: 0,
    priority: "medium",
    dueDate: null,
    scheduledTime: null,
    projectId: "p-1",
    tags: [],
    subtasks: [],
    recurrence: null,
    completedAt: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: "p-1",
    name: "Orbito",
    description: "Workspace build",
    color: "indigo",
    icon: "folder",
    status: "active",
    startDate: "2026-12-01",
    deadline: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("Project business logic", () => {
  it("calculates real project progress from linked tasks", () => {
    expect(calculateProjectProgress([])).toEqual({
      total: 0,
      completed: 0,
      inProgress: 0,
      remaining: 0,
      overdue: 0,
      percentage: 0,
    });

    const summary = calculateProjectProgress(
      [
        makeTask({ id: "1", status: "done", dueDate: "2026-12-10" }),
        makeTask({ id: "2", status: "in_progress", dueDate: "2026-12-15" }),
        makeTask({ id: "3", status: "todo", dueDate: "2026-12-25" }),
        makeTask({ id: "4", status: "done", dueDate: null }),
      ],
      "2026-12-18"
    );

    expect(summary).toEqual({
      total: 4,
      completed: 2,
      inProgress: 1,
      remaining: 2,
      overdue: 1,
      percentage: 50,
    });
  });

  it("filters projects by search query and archived status", () => {
    const projects = [
      makeProject({ id: "1", name: "Alpha", status: "active" }),
      makeProject({ id: "2", name: "Beta", status: "archived" }),
    ];

    expect(
      filterProjects(projects, "", "non_archived").map((p) => p.id)
    ).toEqual(["1"]);
    expect(filterProjects(projects, "beta", "all").map((p) => p.id)).toEqual([
      "2",
    ]);
  });

  it("sorts all-projects board sections alphabetically and by created date", () => {
    const entries = [
      { project: makeProject({ id: "g", name: "Gamma" }), tasks: [] },
      { project: makeProject({ id: "a", name: "Alpha" }), tasks: [] },
      {
        project: makeProject({
          id: "b",
          name: "Beta",
          createdAt: "2026-12-03T10:00:00.000Z",
        }),
        tasks: [],
      },
    ];
    const ids = (result: readonly ProjectBoardSortEntry[]) =>
      result.map((entry) => entry.project.id);

    expect(ids(sortProjectBoards(entries, "title", "asc"))).toEqual([
      "a",
      "b",
      "g",
    ]);
    expect(ids(sortProjectBoards(entries, "title", "desc"))).toEqual([
      "g",
      "b",
      "a",
    ]);
    // All alpha? created dates tie at 2026-12-01, so name breaks the tie.
    expect(ids(sortProjectBoards(entries, "createdAt", "desc"))).toEqual([
      "b",
      "a",
      "g",
    ]);
  });

  it("sorts projects by nearest open task due date or project deadline", () => {
    const entries = [
      {
        project: makeProject({
          id: "a",
          name: "Alpha",
          deadline: "2026-12-31",
        }),
        tasks: [],
      },
      {
        project: makeProject({ id: "b", name: "Beta", deadline: null }),
        tasks: [makeTask({ id: "b1", dueDate: "2026-12-20" })],
      },
      {
        project: makeProject({
          id: "c",
          name: "Charlie",
          deadline: "2027-01-05",
        }),
        tasks: [
          makeTask({ id: "c1", status: "done", dueDate: "2026-12-01" }),
        ],
      },
      {
        project: makeProject({ id: "d", name: "Delta", deadline: null }),
        tasks: [
          makeTask({ id: "d1", status: "done", dueDate: "2026-12-01" }),
        ],
      },
    ];
    const ids = (result: readonly ProjectBoardSortEntry[]) =>
      result.map((entry) => entry.project.id);

    expect(ids(sortProjectBoards(entries, "dueDate", "asc"))).toEqual([
      "b",
      "a",
      "c",
      "d",
    ]);
    // Undated projects stay last in both directions.
    expect(ids(sortProjectBoards(entries, "dueDate", "desc"))).toEqual([
      "c",
      "a",
      "b",
      "d",
    ]);
  });

  it("sorts projects by their highest-priority open task and ignores completed columns", () => {
    const published: TaskStatus = {
      id: "custom-done",
      projectId: "p-c",
      preset: null,
      name: "Published",
      color: "emerald",
      kind: "done",
      order: 0,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };
    const statusMap = new Map([[published.id, published]]);
    const entries = [
      {
        project: makeProject({ id: "a", name: "Alpha" }),
        tasks: [
          makeTask({ id: "a1", priority: "low" }),
          makeTask({ id: "a2", priority: "urgent" }),
        ],
      },
      {
        project: makeProject({ id: "b", name: "Beta" }),
        tasks: [makeTask({ id: "b1", priority: "medium" })],
      },
      {
        project: makeProject({ id: "c", name: "Charlie" }),
        tasks: [
          makeTask({
            id: "c1",
            priority: "urgent",
            status: published.id,
          }),
        ],
      },
    ];
    const ids = (result: readonly ProjectBoardSortEntry[]) =>
      result.map((entry) => entry.project.id);

    expect(
      ids(sortProjectBoards(entries, "priority", "desc", "en", statusMap))
    ).toEqual(["a", "b", "c"]);
    expect(
      ids(sortProjectBoards(entries, "priority", "asc", "en", statusMap))
    ).toEqual(["b", "a", "c"]);
  });
});
