import { describe, expect, it } from "vitest";
import {
  applyBoardMove,
  getNextOrder,
  moveTaskInColumns,
  sortTasksForBoard,
  type BoardColumnData,
} from "@/features/tasks/task-board-logic";
import { createDefaultStatuses } from "@/features/tasks/task-status-logic";
import type { Task } from "@/types/domain";

function makeTask(overrides: Partial<Task> & { id: string }): Task {
  return {
    title: overrides.id,
    description: "",
    status: "todo",
    order: 0,
    priority: "medium",
    dueDate: null,
    scheduledTime: null,
    projectId: "p1",
    tags: [],
    subtasks: [],
    recurrence: null,
    completedAt: null,
    createdAt: "2026-12-18T10:00:00.000Z",
    updatedAt: "2026-12-18T10:00:00.000Z",
    ...overrides,
  };
}

describe("Task board ordering logic", () => {
  it("sorts columns by manual order with creation time and id tiebreakers", () => {
    const tasks = [
      makeTask({
        id: "b",
        order: 1,
        createdAt: "2026-12-18T10:00:00.000Z",
      }),
      makeTask({
        id: "a",
        order: 1,
        createdAt: "2026-12-17T10:00:00.000Z",
      }),
      makeTask({
        id: "c",
        order: 0,
        createdAt: "2026-12-18T10:00:00.000Z",
      }),
    ];
    expect(sortTasksForBoard(tasks).map((task) => task.id)).toEqual([
      "c",
      "a",
      "b",
    ]);
  });

  it("inserts a card at a final index when crossing columns", () => {
    const tasks = [
      makeTask({ id: "a", status: "todo", order: 0 }),
      makeTask({ id: "b", status: "done", order: 0 }),
      makeTask({ id: "c", status: "done", order: 1 }),
    ];

    const result = applyBoardMove(tasks, "a", "done", 1);
    expect(result?.statusChanged).toBe(true);
    expect(result?.targetIndex).toBe(1);
    expect(result?.updates).toEqual([
      { id: "a", status: "done", order: 1, changedStatus: true },
      { id: "c", status: "done", order: 2, changedStatus: false },
    ]);
  });

  it("reorders a card inside the same column", () => {
    const tasks = [
      makeTask({ id: "a", order: 0 }),
      makeTask({ id: "b", order: 1 }),
      makeTask({ id: "c", order: 2 }),
    ];

    const moveDown = applyBoardMove(tasks, "a", "todo", 2);
    expect(moveDown?.statusChanged).toBe(false);
    expect(
      moveDown?.updates.map((update) => [update.id, update.order])
    ).toEqual([
      ["b", 0],
      ["c", 1],
      ["a", 2],
    ]);

    const moveUp = applyBoardMove(tasks, "c", "todo", 0);
    expect(
      moveUp?.updates.map((update) => [update.id, update.order])
    ).toEqual([
      ["c", 0],
      ["a", 1],
      ["b", 2],
    ]);
  });

  it("clamps the index when dropping past the end of a column", () => {
    const tasks = [
      makeTask({ id: "a", status: "todo", order: 0 }),
      makeTask({ id: "b", status: "done", order: 0 }),
    ];

    const result = applyBoardMove(tasks, "a", "done", 99);
    expect(result?.targetIndex).toBe(1);
    expect(result?.updates).toEqual([
      { id: "a", status: "done", order: 1, changedStatus: true },
    ]);
  });

  it("returns null for a missing task or a no-op drop", () => {
    const tasks = [makeTask({ id: "a", order: 0 })];
    expect(applyBoardMove(tasks, "missing", "todo", 0)).toBeNull();
    expect(applyBoardMove(tasks, "a", "todo", 0)?.updates).toEqual([]);
  });

  it("moves tasks between immutable local column snapshots", () => {
    const statuses = createDefaultStatuses("p1");
    const todo = statuses.find((status) => status.kind === "todo")!;
    const done = statuses.find((status) => status.kind === "done")!;
    const columns: BoardColumnData[] = [
      {
        status: todo,
        tasks: [makeTask({ id: "a", order: 0 }), makeTask({ id: "b", order: 1 })],
      },
      {
        status: done,
        tasks: [makeTask({ id: "c", status: done.id, order: 0 })],
      },
    ];

    const moved = moveTaskInColumns(columns, "a", done.id, 0);
    expect(moved?.find((column) => column.status.id === todo.id)?.tasks.map((task) => task.id)).toEqual(["b"]);
    expect(moved?.find((column) => column.status.id === done.id)?.tasks.map((task) => task.id)).toEqual(["a", "c"]);
    // Original snapshot remains untouched.
    expect(columns[0]?.tasks.map((task) => task.id)).toEqual(["a", "b"]);
    expect(columns[1]?.tasks.map((task) => task.id)).toEqual(["c"]);

    const clamped = moveTaskInColumns(columns, "b", done.id, 99);
    expect(clamped?.find((column) => column.status.id === done.id)?.tasks.map((task) => task.id)).toEqual(["c", "b"]);
    expect(moveTaskInColumns(columns, "missing", done.id, 0)).toBeNull();
    expect(moveTaskInColumns(columns, "a", "missing", 0)).toBeNull();
  });

  it("calculates the next order at the end of a column", () => {
    expect(getNextOrder([])).toBe(0);
    expect(getNextOrder([{ order: 0 }, { order: 4 }, { order: 2 }])).toBe(5);
  });
});
