import { describe, expect, it } from "vitest";
import {
  buildInsightSummary,
  getChartTickLabel,
  getInsightRangeDates,
  TASK_PRIORITY_ORDER,
  type InsightsDataset,
} from "@/features/insights/insight-logic";
import { toLocalDate } from "@/lib/dates/format";
import { formatNumber } from "@/lib/i18n/formatters";
import type {
  Habit,
  HabitCompletion,
  Project,
  Task,
} from "@/types/domain";

const TODAY = "2026-12-18";
const TIMESTAMP = "2026-12-01T10:00:00.000Z";

function localNoonTimestamp(isoDate: string): string {
  const date = toLocalDate(isoDate);
  if (!date) throw new Error(`Invalid test date: ${isoDate}`);
  return date.toISOString();
}

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: "project-1",
    name: "Launch",
    description: "",
    color: "indigo",
    icon: "folder",
    status: "active",
    startDate: "2026-12-01",
    deadline: null,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    ...overrides,
  };
}

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: "task-1",
    title: "Task",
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
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    ...overrides,
  };
}

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: "habit-1",
    name: "Read",
    description: "",
    icon: "book",
    color: "teal",
    frequency: { type: "daily" },
    archived: false,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    ...overrides,
  };
}

function makeCompletion(
  habitId: string,
  date: string,
  id = `${habitId}:${date}`
): HabitCompletion {
  return {
    id,
    habitId,
    date,
    completedAt: TIMESTAMP,
  };
}

function buildDataset(): InsightsDataset {
  const project = makeProject({ id: "p1", name: "Launch" });
  const emptyArchived = makeProject({
    id: "p2",
    name: "Old archive",
    status: "archived",
  });

  const tasks: Task[] = [
    makeTask({
      id: "t-done-today",
      status: "done",
      priority: "urgent",
      projectId: "p1",
      completedAt: localNoonTimestamp("2026-12-18"),
    }),
    makeTask({
      id: "t-done-2d",
      status: "done",
      priority: "medium",
      projectId: "p1",
      completedAt: localNoonTimestamp("2026-12-16"),
    }),
    makeTask({
      id: "t-done-old",
      status: "done",
      priority: "low",
      projectId: null,
      completedAt: localNoonTimestamp("2026-11-28"),
    }),
    makeTask({
      id: "t-open-overdue",
      status: "in_progress",
      priority: "urgent",
      projectId: "p1",
      dueDate: "2026-12-17",
    }),
    makeTask({
      id: "t-open-today",
      status: "todo",
      priority: "high",
      dueDate: TODAY,
    }),
    makeTask({
      id: "t-open-low",
      status: "todo",
      priority: "low",
    }),
  ];

  const habits: Habit[] = [
    makeHabit({ id: "h1", name: "Read" }),
    makeHabit({ id: "h2", name: "Walk" }),
    makeHabit({ id: "h3", name: "Archived habit", archived: true }),
  ];

  const completions: HabitCompletion[] = [
    makeCompletion("h1", "2026-12-18", "c1"),
    makeCompletion("h1", "2026-12-17", "c2"),
    makeCompletion("h1", "2026-12-08", "c3"),
    makeCompletion("h2", "2026-12-18", "c4"),
    makeCompletion("h3", "2026-12-18", "c5"),
    // Duplicate habit/day and orphan habit records must not inflate totals.
    makeCompletion("h1", "2026-12-18", "c6"),
    makeCompletion("missing-habit", "2026-12-18", "c7"),
  ];

  return {
    tasks,
    projects: [project, emptyArchived],
    habits,
    habitCompletions: completions,
  };
}

describe("Insights logic", () => {
  it("builds inclusive range dates ending today", () => {
    const week = getInsightRangeDates(7, TODAY);
    expect(week).toEqual([
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
    ]);

    const month = getInsightRangeDates(30, TODAY);
    expect(month).toHaveLength(30);
    expect(month[0]).toBe("2026-11-19");
    expect(month[29]).toBe(TODAY);
    expect(getInsightRangeDates(7, "not-a-date")).toEqual([]);
  });

  it("returns a meaningful empty summary when no activity exists", () => {
    const summary = buildInsightSummary(
      { tasks: [], projects: [], habits: [], habitCompletions: [] },
      TODAY,
      7
    );

    expect(summary.hasActivity).toBe(false);
    expect(summary.completionRate).toBeNull();
    expect(summary.totalTasks).toBe(0);
    expect(summary.taskCompletionsByDay).toHaveLength(7);
    expect(summary.taskCompletionsByDay.every((point) => point.count === 0)).toBe(
      true
    );
    expect(summary.habitCheckInsByDay).toHaveLength(7);
    expect(summary.habitCheckInsInRange).toBe(0);
    expect(summary.activeHabitRows).toEqual([]);
    expect(summary.projectRows).toEqual([]);
    expect(summary.priorityRows.map((row) => row.priority)).toEqual(
      TASK_PRIORITY_ORDER
    );
    expect(summary.priorityRows.every((row) => row.count === 0)).toBe(true);
  });

  it("calculates task, habit, priority, and project totals from real records", () => {
    const dataset = buildDataset();
    const week = buildInsightSummary(dataset, TODAY, 7);

    expect(week.hasActivity).toBe(true);
    expect(week.rangeStart).toBe("2026-12-12");
    expect(week.rangeEnd).toBe(TODAY);
    expect(week.totalTasks).toBe(6);
    expect(week.doneTasks).toBe(3);
    expect(week.openTasks).toBe(3);
    expect(week.overdueOpenTasks).toBe(1);
    expect(week.dueTodayOpenTasks).toBe(1);
    expect(week.completionRate).toBe(50);
    expect(week.completedTasksInRange).toBe(2);

    const taskCounts = new Map(
      week.taskCompletionsByDay.map((point) => [point.date, point.count])
    );
    expect(taskCounts.get("2026-12-18")).toBe(1);
    expect(taskCounts.get("2026-12-16")).toBe(1);
    expect(taskCounts.get("2026-12-15")).toBe(0);

    // Archived and duplicate check-ins still count once per habit per day;
    // orphan completions with no stored habit are ignored.
    const habitCounts = new Map(
      week.habitCheckInsByDay.map((point) => [point.date, point.count])
    );
    expect(habitCounts.get("2026-12-18")).toBe(3);
    expect(habitCounts.get("2026-12-17")).toBe(1);
    expect(week.habitCheckInsInRange).toBe(4);

    expect(week.activeHabitRows).toHaveLength(2);
    expect(week.activeHabitRows[0]).toMatchObject({
      habit: { id: "h1", name: "Read" },
      checkInsInRange: 2,
      currentStreak: 2,
    });
    expect(week.activeHabitRows[1]).toMatchObject({
      habit: { id: "h2", name: "Walk" },
      checkInsInRange: 1,
      currentStreak: 1,
    });

    expect(week.priorityRows).toEqual([
      { priority: "urgent", count: 1 },
      { priority: "high", count: 1 },
      { priority: "medium", count: 0 },
      { priority: "low", count: 1 },
    ]);

    // Active project with 2 of 3 tasks done (67%), archived empty project
    // omitted, and a final row for the 3 unassigned tasks (33%).
    expect(week.projectRows).toEqual([
      {
        id: "p1",
        name: "Launch",
        total: 3,
        completed: 2,
        remaining: 1,
        percentage: 67,
      },
      {
        id: null,
        name: "",
        total: 3,
        completed: 1,
        remaining: 2,
        percentage: 33,
      },
    ]);
  });

  it("widens completed-task and check-in counts for the 30-day range", () => {
    const month = buildInsightSummary(buildDataset(), TODAY, 30);

    expect(month.completedTasksInRange).toBe(3);
    expect(month.habitCheckInsInRange).toBe(5);
    expect(month.taskCompletionsByDay[0]).toEqual({
      date: "2026-11-19",
      count: 0,
    });
    expect(month.activeHabitRows[0]).toMatchObject({
      checkInsInRange: 3,
      currentStreak: 2,
    });
    // Overall completion rate is independent of the selected range.
    expect(month.completionRate).toBe(50);
  });

  it("keeps archived habits out of active rows while retaining their history", () => {
    const summary = buildInsightSummary(
      {
        tasks: [],
        projects: [],
        habits: [makeHabit({ id: "arch", name: "Old", archived: true })],
        habitCompletions: [makeCompletion("arch", TODAY)],
      },
      TODAY,
      7
    );

    expect(summary.hasActivity).toBe(true);
    expect(summary.habitCheckInsInRange).toBe(1);
    expect(summary.activeHabitRows).toEqual([]);
  });

  it("ignores malformed completion timestamps when grouping task completions", () => {
    const summary = buildInsightSummary(
      {
        tasks: [
          makeTask({
            id: "bad",
            status: "done",
            completedAt: "not-a-timestamp",
          }),
        ],
        projects: [],
        habits: [],
        habitCompletions: [],
      },
      TODAY,
      7
    );

    expect(summary.doneTasks).toBe(1);
    expect(summary.completedTasksInRange).toBe(0);
    expect(summary.completionRate).toBe(100);
  });

  it("formats axis labels for both locales and both ranges", () => {
    const enWeekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const faWeekdays = ["ی", "د", "س", "چ", "پ", "ج", "ش"];

    expect(getChartTickLabel(TODAY, "en", 7, enWeekdays)).toBe("Fri");
    expect(getChartTickLabel("2026-12-13", "en", 7, enWeekdays)).toBe("Sun");
    expect(getChartTickLabel(TODAY, "fa", 7, faWeekdays)).toBe("ج");

    expect(getChartTickLabel(TODAY, "en", 30, enWeekdays)).toBe("18");
    expect(getChartTickLabel("2026-12-01", "en", 30, enWeekdays)).toBe("1");
    // 18 Dec 2026 is 27 Azar 1405 in the Jalali calendar.
    expect(getChartTickLabel(TODAY, "fa", 30, faWeekdays)).toBe(
      formatNumber(27, "fa")
    );
    expect(getChartTickLabel("not-a-date", "en", 7, enWeekdays)).toBe(
      "not-a-date"
    );
  });
});
