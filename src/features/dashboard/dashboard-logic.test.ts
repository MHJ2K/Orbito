import { describe, expect, it } from "vitest";
import {
  buildDashboardSummary,
  DASHBOARD_EVENT_HORIZON_DAYS,
  isDefaultDashboardLayout,
  moveDashboardWidget,
  normalizeDashboardLayout,
  setDashboardWidgetVisibility,
  type DashboardDataset,
} from "@/features/dashboard/dashboard-logic";
import { DEFAULT_DASHBOARD_LAYOUT } from "@/lib/storage/preferences";
import type {
  CalendarEvent,
  DashboardWidgetId,
  Habit,
  HabitCompletion,
  ISODateString,
  Project,
  Task,
} from "@/types/domain";

const TODAY: ISODateString = "2026-12-18";

function localNoonISO(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year ?? 2026, (month ?? 1) - 1, day ?? 1, 12, 0, 0).toISOString();
}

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

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: "p-1",
    name: "Project",
    description: "",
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

function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: "h-1",
    name: "Habit",
    description: "",
    icon: "target",
    color: "indigo",
    frequency: { type: "daily" },
    archived: false,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

function makeCompletion(
  habitId: string,
  date: ISODateString
): HabitCompletion {
  return {
    id: `c-${habitId}-${date}`,
    habitId,
    date,
    completedAt: `${date}T12:00:00.000Z`,
  };
}

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: "e-1",
    title: "Event",
    description: "",
    allDay: false,
    startDate: TODAY,
    endDate: TODAY,
    startTime: "09:00",
    endTime: "10:00",
    color: "indigo",
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("Dashboard summary logic", () => {
  const dataset: DashboardDataset = {
    tasks: [
      makeTask({
        id: "overdue-open",
        title: "Pay invoice",
        dueDate: "2026-12-15",
        priority: "high",
        projectId: "p-1",
      }),
      makeTask({
        id: "overdue-done-today",
        title: "Send late report",
        status: "done",
        dueDate: "2026-12-10",
        completedAt: localNoonISO(TODAY),
      }),
      makeTask({
        id: "due-today-done",
        title: "Finish slides",
        status: "done",
        dueDate: TODAY,
        completedAt: localNoonISO(TODAY),
        projectId: "p-1",
      }),
      makeTask({
        id: "due-today-open",
        title: "Call clinic",
        dueDate: TODAY,
        priority: "low",
        scheduledTime: "14:30",
      }),
      makeTask({
        id: "upcoming-scheduled",
        title: "Dentist",
        dueDate: "2026-12-20",
        scheduledTime: "09:00",
      }),
      makeTask({
        id: "upcoming-deadline",
        title: "Renew passport",
        dueDate: "2026-12-25",
      }),
      makeTask({
        id: "done-future",
        title: "Already finished",
        status: "done",
        dueDate: "2026-12-22",
        completedAt: localNoonISO("2026-12-17"),
      }),
      makeTask({ id: "no-due", title: "Someday idea" }),
    ],
    projects: [
      makeProject({ id: "p-1", name: "Release", deadline: "2026-12-30" }),
      makeProject({ id: "p-2", name: "Archived", status: "archived" }),
    ],
    habits: [
      makeHabit({
        id: "h-1",
        name: "Read",
        createdAt: "2026-12-01T10:00:00.000Z",
      }),
      makeHabit({
        id: "h-2",
        name: "Walk",
        createdAt: "2026-12-02T10:00:00.000Z",
      }),
      makeHabit({
        id: "h-3",
        name: "Archived habit",
        archived: true,
        createdAt: "2026-12-03T10:00:00.000Z",
      }),
    ],
    habitCompletions: [
      makeCompletion("h-1", "2026-12-18"),
      makeCompletion("h-1", "2026-12-17"),
      makeCompletion("h-2", "2026-12-17"),
      makeCompletion("h-3", "2026-12-18"),
    ],
    calendarEvents: [
      makeEvent({
        id: "multi",
        title: "Conference",
        startDate: "2026-12-17",
        endDate: "2026-12-19",
        startTime: "09:00",
        endTime: "17:00",
      }),
      makeEvent({
        id: "today",
        title: "Lunch",
        allDay: true,
        startDate: TODAY,
        endDate: TODAY,
        startTime: null,
        endTime: null,
      }),
      makeEvent({
        id: "horizon",
        title: "New Year",
        allDay: true,
        startDate: "2027-01-01",
        endDate: "2027-01-01",
        startTime: null,
        endTime: null,
      }),
      makeEvent({
        id: "after",
        title: "Later",
        startDate: "2027-01-02",
        endDate: "2027-01-02",
      }),
    ],
  };

  it("computes accurate today progress, overdue, and due-today ordering", () => {
    const summary = buildDashboardSummary(dataset, TODAY);

    expect(summary.todayISO).toBe(TODAY);
    expect(summary.todayProgress).toEqual({
      total: 4,
      completed: 2,
      remaining: 2,
      percentage: 50,
      completedToday: 2,
      overdueOpen: 1,
      dueTodayTotal: 2,
      dueTodayCompleted: 1,
    });
    expect(summary.today.overdue.map((task) => task.id)).toEqual([
      "overdue-open",
    ]);
    expect(summary.today.dueToday.map((task) => task.id)).toEqual([
      "due-today-open",
      "due-today-done",
    ]);
  });

  it("collects upcoming deadlines, scheduled tasks, and events inside the horizon", () => {
    const summary = buildDashboardSummary(dataset, TODAY);

    expect(DASHBOARD_EVENT_HORIZON_DAYS).toBe(14);
    expect(summary.upcoming.horizonEndISO).toBe("2027-01-01");
    expect(summary.upcoming.deadlines.map((task) => task.id)).toEqual([
      "upcoming-scheduled",
      "upcoming-deadline",
    ]);
    expect(summary.upcoming.scheduledTasks.map((task) => task.id)).toEqual([
      "upcoming-scheduled",
    ]);
    expect(summary.upcoming.events.map((event) => event.id)).toEqual([
      "multi",
      "today",
      "horizon",
    ]);
  });

  it("calculates project progress and excludes archived projects", () => {
    const summary = buildDashboardSummary(dataset, TODAY);

    expect(summary.projects).toHaveLength(1);
    const item = summary.projects[0];
    expect(item?.project.id).toBe("p-1");
    expect(item?.progress).toEqual({
      total: 2,
      completed: 1,
      inProgress: 0,
      remaining: 1,
      overdue: 1,
      percentage: 50,
    });
  });

  it("summarizes active habit streaks and today's completions", () => {
    const summary = buildDashboardSummary(dataset, TODAY);

    expect(summary.habits.totalActive).toBe(2);
    expect(summary.habits.completedTodayCount).toBe(1);
    expect(
      summary.habits.items.map((item) => ({
        id: item.habit.id,
        completedToday: item.completedToday,
        streak: item.currentStreak,
      }))
    ).toEqual([
      { id: "h-1", completedToday: true, streak: 2 },
      { id: "h-2", completedToday: false, streak: 1 },
    ]);
  });

  it("returns a null percentage when nothing is due or overdue", () => {
    const summary = buildDashboardSummary(
      {
        tasks: [],
        projects: [],
        habits: [],
        habitCompletions: [],
        calendarEvents: [],
      },
      TODAY
    );

    expect(summary.todayProgress.percentage).toBeNull();
    expect(summary.todayProgress.total).toBe(0);
    expect(summary.today.overdue).toEqual([]);
    expect(summary.today.dueToday).toEqual([]);
    expect(summary.upcoming.deadlines).toEqual([]);
    expect(summary.upcoming.scheduledTasks).toEqual([]);
    expect(summary.upcoming.events).toEqual([]);
    expect(summary.projects).toEqual([]);
    expect(summary.habits).toEqual({
      items: [],
      completedTodayCount: 0,
      totalActive: 0,
    });
  });
});

describe("Dashboard layout logic", () => {
  it("fills in missing entries and restores defaults for nullish input", () => {
    expect(normalizeDashboardLayout(null)).toEqual(DEFAULT_DASHBOARD_LAYOUT);
    expect(normalizeDashboardLayout(undefined)).toEqual(
      DEFAULT_DASHBOARD_LAYOUT
    );
    expect(normalizeDashboardLayout([])).toEqual(DEFAULT_DASHBOARD_LAYOUT);
  });

  it("dedupes, drops unknown widgets, sorts by order, and reindexes", () => {
    const normalized = normalizeDashboardLayout([
      { id: "quick_actions", visible: false, order: 9 },
      { id: "today_progress", visible: true, order: -1 },
      { id: "quick_actions", visible: true, order: 3 },
      {
        id: "unknown_widget" as DashboardWidgetId,
        visible: true,
        order: 0,
      },
    ]);

    expect(normalized.map((item) => item.id)).toEqual([
      "today_progress",
      "quick_actions",
      "today_tasks",
      "upcoming",
      "projects_overview",
      "habit_summary",
    ]);
    expect(normalized.map((item) => item.order)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(
      normalized.find((item) => item.id === "quick_actions")?.visible
    ).toBe(false);
  });

  it("toggles visibility without mutating the default layout", () => {
    const hidden = setDashboardWidgetVisibility(
      DEFAULT_DASHBOARD_LAYOUT,
      "upcoming",
      false
    );

    expect(hidden.find((item) => item.id === "upcoming")?.visible).toBe(false);
    expect(
      DEFAULT_DASHBOARD_LAYOUT.find((item) => item.id === "upcoming")?.visible
    ).toBe(true);
    expect(isDefaultDashboardLayout(hidden)).toBe(false);
    expect(
      isDefaultDashboardLayout(
        setDashboardWidgetVisibility(
          DEFAULT_DASHBOARD_LAYOUT,
          "upcoming",
          true
        )
      )
    ).toBe(true);
  });

  it("moves widgets in bounds and keeps a contiguous order", () => {
    const moved = moveDashboardWidget(
      DEFAULT_DASHBOARD_LAYOUT,
      "today_tasks",
      "up"
    );

    expect(moved.map((item) => item.id)).toEqual([
      "today_tasks",
      "today_progress",
      "upcoming",
      "projects_overview",
      "habit_summary",
      "quick_actions",
    ]);
    expect(moved.map((item) => item.order)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(isDefaultDashboardLayout(moved)).toBe(false);

    expect(
      moveDashboardWidget(DEFAULT_DASHBOARD_LAYOUT, "today_progress", "up").map(
        (item) => item.id
      )
    ).toEqual(DEFAULT_DASHBOARD_LAYOUT.map((item) => item.id));
    expect(
      moveDashboardWidget(DEFAULT_DASHBOARD_LAYOUT, "quick_actions", "down").map(
        (item) => item.id
      )
    ).toEqual(DEFAULT_DASHBOARD_LAYOUT.map((item) => item.id));
  });

  it("recognizes default and customized layouts accurately", () => {
    expect(isDefaultDashboardLayout(DEFAULT_DASHBOARD_LAYOUT)).toBe(true);
    expect(isDefaultDashboardLayout(normalizeDashboardLayout(undefined))).toBe(
      true
    );

    const reordered = DEFAULT_DASHBOARD_LAYOUT.map((item) => ({ ...item }));
    const first = reordered[0];
    const second = reordered[1];
    if (first && second) {
      first.order = 1;
      second.order = 0;
    }
    expect(isDefaultDashboardLayout(reordered)).toBe(false);
  });
});
