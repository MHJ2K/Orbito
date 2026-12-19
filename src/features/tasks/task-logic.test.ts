import { describe, expect, it } from "vitest";
import {
  calculateNextRecurrenceDate,
  DEFAULT_TASK_FILTERS,
  filterTasks,
  groupTasksForSchedule,
  isTaskOverdue,
  sortTasks,
} from "@/features/tasks/task-logic";
import type { Task } from "@/types/domain";

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: "t-1",
    title: "Sample task",
    description: "",
    status: "todo",
    order: 0,
    priority: "medium",
    dueDate: null,
    scheduledTime: null,
    projectId: null,
    tags: [],
    subtasks: [],
    recurrence: null,
    completedAt: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("Task business logic", () => {
  it("calculates next recurrence dates across daily, weekly, monthly, and weekdays", () => {
    expect(
      calculateNextRecurrenceDate("2026-12-18", {
        frequency: "daily",
        interval: 2,
      })
    ).toBe("2026-12-20");

    expect(
      calculateNextRecurrenceDate("2026-12-18", {
        frequency: "weekly",
        interval: 1,
      })
    ).toBe("2026-12-25");

    // Month-end clamping: Jan 31 + 1 month -> Feb 28 (2026 is not leap)
    expect(
      calculateNextRecurrenceDate("2026-01-31", {
        frequency: "monthly",
        interval: 1,
      })
    ).toBe("2026-02-28");

    // 2026-12-18 is Friday (day 5); weekdays [0=Sun, 2=Tue] -> 2026-12-20 (Sun)
    expect(
      calculateNextRecurrenceDate("2026-12-18", {
        frequency: "weekdays",
        interval: 1,
        weekdays: [0, 2],
      })
    ).toBe("2026-12-20");
  });

  it("detects overdue tasks accurately without flagging completed tasks", () => {
    const overdue = makeTask({ dueDate: "2026-12-17", status: "todo" });
    const dueToday = makeTask({ dueDate: "2026-12-18", status: "todo" });
    const doneOld = makeTask({ dueDate: "2026-12-10", status: "done" });

    expect(isTaskOverdue(overdue, "2026-12-18")).toBe(true);
    expect(isTaskOverdue(dueToday, "2026-12-18")).toBe(false);
    expect(isTaskOverdue(doneOld, "2026-12-18")).toBe(false);
  });

  it("filters tasks by status, priority, project, due bucket, tag, and search text", () => {
    const tasks = [
      makeTask({
        id: "1",
        title: "Write report",
        description: "Quarterly notes",
        priority: "urgent",
        projectId: "p1",
        dueDate: "2026-12-17",
        tags: ["work"],
      }),
      makeTask({
        id: "2",
        title: "Buy groceries",
        priority: "low",
        dueDate: "2026-12-18",
        tags: ["home"],
      }),
      makeTask({
        id: "3",
        title: "Completed item",
        status: "done",
        priority: "high",
        dueDate: "2026-12-19",
      }),
    ];

    expect(
      filterTasks(
        tasks,
        { ...DEFAULT_TASK_FILTERS, due: "overdue" },
        "2026-12-18"
      ).map((t) => t.id)
    ).toEqual(["1"]);

    expect(
      filterTasks(
        tasks,
        { ...DEFAULT_TASK_FILTERS, search: "quarterly", projectId: "p1" },
        "2026-12-18"
      ).map((t) => t.id)
    ).toEqual(["1"]);

    expect(
      filterTasks(
        tasks,
        { ...DEFAULT_TASK_FILTERS, tag: "home" },
        "2026-12-18"
      ).map((t) => t.id)
    ).toEqual(["2"]);
  });

  it("sorts tasks by priority and due date placing undated tasks last", () => {
    const tasks = [
      makeTask({ id: "a", priority: "low", dueDate: null }),
      makeTask({ id: "b", priority: "urgent", dueDate: "2026-12-25" }),
      makeTask({ id: "c", priority: "high", dueDate: "2026-12-19" }),
    ];

    expect(sortTasks(tasks, "priority", "desc").map((t) => t.id)).toEqual([
      "b",
      "c",
      "a",
    ]);

    expect(sortTasks(tasks, "dueDate", "asc").map((t) => t.id)).toEqual([
      "c",
      "b",
      "a",
    ]);
  });

  it("groups tasks into overdue, today, upcoming dates, unscheduled, and completed", () => {
    const tasks = [
      makeTask({ id: "1", dueDate: "2026-12-17" }),
      makeTask({ id: "2", dueDate: "2026-12-18" }),
      makeTask({ id: "3", dueDate: "2026-12-22" }),
      makeTask({ id: "4", dueDate: null }),
      makeTask({ id: "5", dueDate: "2026-12-18", status: "done" }),
    ];

    const grouped = groupTasksForSchedule(tasks, "2026-12-18");
    expect(grouped.overdue.map((t) => t.id)).toEqual(["1"]);
    expect(grouped.today.map((t) => t.id)).toEqual(["2"]);
    expect(grouped.upcoming).toHaveLength(1);
    expect(grouped.upcoming[0]?.date).toBe("2026-12-22");
    expect(grouped.unscheduled.map((t) => t.id)).toEqual(["4"]);
    expect(grouped.completed.map((t) => t.id)).toEqual(["5"]);
  });
});
