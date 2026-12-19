import { describe, expect, it } from "vitest";
import {
  calculateCurrentStreak,
  filterHabits,
  getCompletionDateSet,
  getHabitTodaySummary,
  getHabitWeekCompletionCount,
  getHabitWeekDates,
  getWeekStartISO,
  isHabitCompletedOnDate,
  isHabitScheduledOnDate,
} from "@/features/habits/habit-logic";
import type {
  Habit,
  HabitCompletion,
  HabitFrequency,
  ISODateString,
} from "@/types/domain";

function makeHabit(frequency: HabitFrequency, id = "h-1"): Habit {
  return {
    id,
    name: "Habit",
    description: "",
    icon: "target",
    color: "indigo",
    frequency,
    archived: false,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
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

function completionsFor(
  habitId: string,
  dates: ISODateString[]
): HabitCompletion[] {
  return dates.map((date) => makeCompletion(habitId, date));
}

describe("Habit week boundaries", () => {
  it("groups weekly-target weeks from Saturday to Friday", () => {
    expect(getWeekStartISO("2026-12-18")).toBe("2026-12-12");
    expect(getWeekStartISO("2026-12-13")).toBe("2026-12-12");
    expect(getWeekStartISO("2026-12-12")).toBe("2026-12-12");
    expect(getWeekStartISO("2026-12-19")).toBe("2026-12-19");
    expect(getWeekStartISO("bad-date")).toBe("bad-date");
  });
});

describe("Habit scheduling", () => {
  it("treats daily and weekly-target habits as schedulable every day", () => {
    expect(
      isHabitScheduledOnDate({ frequency: { type: "daily" } }, "2026-12-18")
    ).toBe(true);
    expect(
      isHabitScheduledOnDate(
        { frequency: { type: "weekly_target", targetPerWeek: 3 } },
        "2026-12-17"
      )
    ).toBe(true);
  });

  it("matches weekday schedules against the local weekday", () => {
    const habit = makeHabit({ type: "weekdays", weekdays: [1, 3, 5] });

    expect(isHabitScheduledOnDate(habit, "2026-12-14")).toBe(true); // Monday
    expect(isHabitScheduledOnDate(habit, "2026-12-17")).toBe(false); // Thursday
    expect(isHabitScheduledOnDate(habit, "2026-12-18")).toBe(true); // Friday
    expect(isHabitScheduledOnDate(habit, "bad-date")).toBe(false);
  });
});

describe("Habit completion lookups", () => {
  const completions = [
    makeCompletion("h-1", "2026-12-18"),
    makeCompletion("h-2", "2026-12-18"),
    makeCompletion("h-1", "2026-12-17"),
  ];

  it("detects whether a habit was completed on a specific date", () => {
    expect(isHabitCompletedOnDate("h-1", completions, "2026-12-18")).toBe(
      true
    );
    expect(isHabitCompletedOnDate("h-1", completions, "2026-12-16")).toBe(
      false
    );
    expect(isHabitCompletedOnDate("h-3", completions, "2026-12-18")).toBe(
      false
    );
  });

  it("builds a per-habit date set", () => {
    expect(Array.from(getCompletionDateSet(completions, "h-1")).sort()).toEqual(
      ["2026-12-17", "2026-12-18"]
    );
    expect(getCompletionDateSet(completions, "h-2")).toEqual(
      new Set(["2026-12-18"])
    );
    expect(getCompletionDateSet([], "h-1").size).toBe(0);
  });
});

describe("Habit streak calculation", () => {
  it("counts consecutive daily completions including today", () => {
    const habit = makeHabit({ type: "daily" });
    const completions = completionsFor("h-1", [
      "2026-12-18",
      "2026-12-17",
      "2026-12-16",
    ]);

    expect(calculateCurrentStreak(habit, completions, "2026-12-18")).toBe(3);
  });

  it("counts a daily streak through yesterday when today is not logged yet", () => {
    const habit = makeHabit({ type: "daily" });
    const completions = completionsFor("h-1", ["2026-12-17", "2026-12-16"]);

    expect(calculateCurrentStreak(habit, completions, "2026-12-18")).toBe(2);
  });

  it("resets a daily streak when yesterday was missed", () => {
    const habit = makeHabit({ type: "daily" });
    const completions = completionsFor("h-1", ["2026-12-18", "2026-12-16"]);

    expect(calculateCurrentStreak(habit, completions, "2026-12-18")).toBe(1);
  });

  it("ignores other habits, future dates, and missing today", () => {
    const habit = makeHabit({ type: "daily" });
    const otherHabit = completionsFor("h-2", [
      "2026-12-18",
      "2026-12-17",
    ]);
    expect(calculateCurrentStreak(habit, otherHabit, "2026-12-18")).toBe(0);

    const futureOnly = completionsFor("h-1", ["2026-12-19"]);
    expect(calculateCurrentStreak(habit, futureOnly, "2026-12-18")).toBe(0);
  });

  it("skips unscheduled days for weekday habits", () => {
    const habit = makeHabit({ type: "weekdays", weekdays: [1, 3, 5] });
    const completions = completionsFor("h-1", [
      "2026-12-18", // Friday
      "2026-12-16", // Wednesday
      "2026-12-14", // Monday
      "2026-12-11", // Friday
    ]);

    expect(calculateCurrentStreak(habit, completions, "2026-12-18")).toBe(4);
  });

  it("keeps a weekday streak alive during the current day until it ends", () => {
    const habit = makeHabit({ type: "weekdays", weekdays: [1, 3, 5] });
    const completions = completionsFor("h-1", [
      "2026-12-16", // Wednesday
      "2026-12-14", // Monday
    ]);

    // Today is a scheduled Friday without a completion yet.
    expect(calculateCurrentStreak(habit, completions, "2026-12-18")).toBe(2);
  });

  it("starts from yesterday when today is not scheduled", () => {
    const habit = makeHabit({ type: "weekdays", weekdays: [1, 3, 5] });
    const completions = completionsFor("h-1", [
      "2026-12-16", // Wednesday
      "2026-12-14", // Monday
      "2026-12-11", // Friday
    ]);

    // Thursday 2026-12-17 is not scheduled.
    expect(calculateCurrentStreak(habit, completions, "2026-12-17")).toBe(3);
  });

  it("counts consecutive weeks that meet the weekly target", () => {
    const habit = makeHabit({ type: "weekly_target", targetPerWeek: 3 });
    const completions = completionsFor("h-1", [
      // Week of Saturday 2026-11-21: missed (only 2).
      "2026-11-22",
      "2026-11-24",
      // Week of Saturday 2026-11-28: met (3).
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      // Week of Saturday 2026-12-05: met (3).
      "2026-12-05",
      "2026-12-07",
      "2026-12-09",
      // Week of Saturday 2026-12-12: met (3).
      "2026-12-12",
      "2026-12-14",
      "2026-12-16",
    ]);

    expect(calculateCurrentStreak(habit, completions, "2026-12-18")).toBe(3);
  });

  it("skips an unmet current week and ignores future completions", () => {
    const habit = makeHabit({ type: "weekly_target", targetPerWeek: 2 });
    const completions = completionsFor("h-1", [
      // Week of Saturday 2026-11-28: met (2).
      "2026-11-28",
      "2026-11-29",
      // Week of Saturday 2026-12-05: met (2).
      "2026-12-05",
      "2026-12-06",
      // Current week of Saturday 2026-12-12: only one so far.
      "2026-12-14",
      // Future completion in the current week must not count.
      "2026-12-19",
    ]);

    expect(calculateCurrentStreak(habit, completions, "2026-12-18")).toBe(2);
  });
});

describe("Habit week strip helpers", () => {
  it("returns the seven Saturday-to-Friday dates for a week", () => {
    const expected = [
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
    ];

    expect(getHabitWeekDates("2026-12-18")).toEqual(expected);
    expect(getHabitWeekDates("2026-12-12")).toEqual(expected);
    expect(getHabitWeekDates("bad-date")).toEqual([]);
  });

  it("counts unique completed days within the Saturday-based week", () => {
    const completions = [
      makeCompletion("h-1", "2026-12-11"), // previous week
      makeCompletion("h-1", "2026-12-12"),
      makeCompletion("h-1", "2026-12-14"),
      makeCompletion("h-1", "2026-12-14"), // duplicate same day
      makeCompletion("h-1", "2026-12-18"),
      makeCompletion("h-2", "2026-12-15"), // other habit
      makeCompletion("h-1", "2026-12-19"), // next week
    ];

    expect(getHabitWeekCompletionCount("h-1", completions, "2026-12-18")).toBe(
      3
    );
    expect(getHabitWeekCompletionCount("h-1", completions, "bad-date")).toBe(
      0
    );
  });
});

describe("Habit today summary and filtering", () => {
  const today = "2026-12-18"; // Friday (day index 5)

  it("summarizes only active habits scheduled for today", () => {
    const habits: Habit[] = [
      makeHabit({ type: "daily" }, "daily"),
      makeHabit({ type: "weekdays", weekdays: [5] }, "friday"),
      makeHabit({ type: "weekdays", weekdays: [1] }, "monday"),
      {
        ...makeHabit({ type: "daily" }, "archived"),
        archived: true,
      },
      makeHabit({ type: "weekly_target", targetPerWeek: 3 }, "weekly"),
    ];

    const completions: HabitCompletion[] = [
      makeCompletion("daily", today),
      makeCompletion("monday", today),
      makeCompletion("archived", today),
      makeCompletion("weekly", today),
    ];

    expect(getHabitTodaySummary(habits, completions, today)).toEqual({
      total: 3,
      completed: 2,
    });
  });

  it("filters by archive status and search, ordering active habits first in All", () => {
    const activeEarly: Habit = {
      ...makeHabit({ type: "daily" }, "active-early"),
      name: "Morning walk",
      description: "Outside before work",
      createdAt: "2026-12-01T10:00:00.000Z",
    };
    const activeLate: Habit = {
      ...makeHabit({ type: "daily" }, "active-late"),
      name: "Read",
      description: "Evening pages",
      createdAt: "2026-12-02T10:00:00.000Z",
    };
    const archived: Habit = {
      ...makeHabit({ type: "daily" }, "archived"),
      name: "Stretch",
      description: "Morning mobility",
      archived: true,
      createdAt: "2026-11-20T10:00:00.000Z",
    };
    const habits = [archived, activeLate, activeEarly];

    // Single-status filters preserve repository order; "all" groups active first.
    expect(filterHabits(habits, "", "active").map((h) => h.id)).toEqual([
      "active-late",
      "active-early",
    ]);
    expect(filterHabits(habits, "", "archived").map((h) => h.id)).toEqual([
      "archived",
    ]);
    expect(filterHabits(habits, "", "all").map((h) => h.id)).toEqual([
      "active-early",
      "active-late",
      "archived",
    ]);

    expect(filterHabits(habits, "  OUTSIDE ", "active").map((h) => h.id)).toEqual(
      ["active-early"]
    );
    expect(filterHabits(habits, "read", "all").map((h) => h.id)).toEqual([
      "active-late",
    ]);
    expect(filterHabits(habits, "stretch", "active")).toEqual([]);
  });
});
