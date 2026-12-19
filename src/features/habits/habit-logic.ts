import { addDays } from "date-fns";
import {
  formatISODateFromDate,
  getTodayISODate,
  toLocalDate,
} from "@/lib/dates/format";
import type {
  Habit,
  HabitCompletion,
  HabitFrequency,
  ISODateString,
} from "@/types/domain";

interface HabitScheduleSource {
  frequency: HabitFrequency;
}

interface HabitStreakSource extends HabitScheduleSource {
  id: string;
}

/** Weekly-target habits use Saturday-based calendar weeks, independent of display locale. */
export function getWeekStartISO(isoDate: ISODateString): ISODateString {
  const localDate = toLocalDate(isoDate);
  if (!localDate) return isoDate;
  const daysSinceSaturday = (localDate.getDay() + 1) % 7;
  return formatISODateFromDate(addDays(localDate, -daysSinceSaturday));
}

export function isHabitScheduledOnDate(
  habit: HabitScheduleSource,
  isoDate: ISODateString
): boolean {
  const frequency = habit.frequency;
  if (frequency.type === "daily" || frequency.type === "weekly_target") {
    return true;
  }
  const localDate = toLocalDate(isoDate);
  if (!localDate) return false;
  return frequency.weekdays.includes(localDate.getDay());
}

export function getCompletionDateSet(
  completions: HabitCompletion[],
  habitId: string
): Set<ISODateString> {
  const dates = new Set<ISODateString>();
  for (const completion of completions) {
    if (completion.habitId === habitId) {
      dates.add(completion.date);
    }
  }
  return dates;
}

function countBackwardsDaily(
  completedDates: Set<ISODateString>,
  todayISO: ISODateString
): number {
  const todayDate = toLocalDate(todayISO);
  if (!todayDate) return 0;

  let cursor = completedDates.has(todayISO)
    ? todayDate
    : addDays(todayDate, -1);
  let streak = 0;

  // Bound the walk to avoid an unbounded loop if malformed dates repeat.
  for (let index = 0; index < 3660; index += 1) {
    const isoDate = formatISODateFromDate(cursor);
    if (!completedDates.has(isoDate)) break;
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

function countBackwardsScheduledWeekdays(
  completedDates: Set<ISODateString>,
  todayISO: ISODateString,
  weekdays: number[]
): number {
  const todayDate = toLocalDate(todayISO);
  if (!todayDate || weekdays.length === 0) return 0;

  const scheduledDays = new Set(weekdays);
  const todayScheduled = scheduledDays.has(todayDate.getDay());

  let cursor =
    todayScheduled && completedDates.has(todayISO)
      ? todayDate
      : addDays(todayDate, -1);
  let streak = 0;

  for (let index = 0; index < 3660; index += 1) {
    if (scheduledDays.has(cursor.getDay())) {
      const isoDate = formatISODateFromDate(cursor);
      if (!completedDates.has(isoDate)) break;
      streak += 1;
    }
    cursor = addDays(cursor, -1);
  }

  return streak;
}

function countBackwardsWeeklyTarget(
  completedDates: Set<ISODateString>,
  todayISO: ISODateString,
  targetPerWeek: number
): number {
  const todayDate = toLocalDate(todayISO);
  if (!todayDate) return 0;

  const safeTarget = Math.max(1, targetPerWeek);
  const countsByWeek = new Map<ISODateString, number>();

  for (const isoDate of completedDates) {
    if (isoDate > todayISO) continue;
    const weekStart = getWeekStartISO(isoDate);
    countsByWeek.set(weekStart, (countsByWeek.get(weekStart) ?? 0) + 1);
  }

  let cursor = toLocalDate(getWeekStartISO(todayISO)) ?? todayDate;
  const currentWeekMet = (countsByWeek.get(formatISODateFromDate(cursor)) ?? 0) >= safeTarget;
  if (!currentWeekMet) {
    cursor = addDays(cursor, -7);
  }

  let streak = 0;
  for (let index = 0; index < 520; index += 1) {
    const weekStart = formatISODateFromDate(cursor);
    if ((countsByWeek.get(weekStart) ?? 0) < safeTarget) break;
    streak += 1;
    cursor = addDays(cursor, -7);
  }

  return streak;
}

export function calculateCurrentStreak(
  habit: HabitStreakSource,
  completions: HabitCompletion[],
  todayISO: ISODateString = getTodayISODate()
): number {
  const completedDates = getCompletionDateSet(completions, habit.id);
  const frequency = habit.frequency;

  if (frequency.type === "daily") {
    return countBackwardsDaily(completedDates, todayISO);
  }

  if (frequency.type === "weekdays") {
    return countBackwardsScheduledWeekdays(
      completedDates,
      todayISO,
      frequency.weekdays
    );
  }

  return countBackwardsWeeklyTarget(
    completedDates,
    todayISO,
    frequency.targetPerWeek
  );
}

export function isHabitCompletedOnDate(
  habitId: Habit["id"],
  completions: HabitCompletion[],
  isoDate: ISODateString
): boolean {
  return completions.some(
    (completion) =>
      completion.habitId === habitId && completion.date === isoDate
  );
}

export type HabitStatusFilter = "active" | "all" | "archived";

/** Returns the seven canonical dates (Saturday through Friday) for the week containing the given date. */
export function getHabitWeekDates(todayISO: ISODateString): ISODateString[] {
  const startDate = toLocalDate(getWeekStartISO(todayISO));
  if (!startDate) return [];
  return Array.from({ length: 7 }, (_, index) =>
    formatISODateFromDate(addDays(startDate, index))
  );
}

/** Counts unique completed days in the canonical Saturday-based week containing the given date. */
export function getHabitWeekCompletionCount(
  habitId: Habit["id"],
  completions: HabitCompletion[],
  todayISO: ISODateString
): number {
  const weekDates = getHabitWeekDates(todayISO);
  if (weekDates.length === 0) return 0;
  const completedDates = getCompletionDateSet(completions, habitId);
  return weekDates.filter((date) => completedDates.has(date)).length;
}

export interface HabitTodaySummary {
  total: number;
  completed: number;
}

/** Summarizes active habits scheduled for the given date and how many are completed. */
export function getHabitTodaySummary(
  habits: Habit[],
  completions: HabitCompletion[],
  todayISO: ISODateString
): HabitTodaySummary {
  let total = 0;
  let completed = 0;
  for (const habit of habits) {
    if (habit.archived || !isHabitScheduledOnDate(habit, todayISO)) continue;
    total += 1;
    if (isHabitCompletedOnDate(habit.id, completions, todayISO)) {
      completed += 1;
    }
  }
  return { total, completed };
}

/** Filters habits by archive scope and text search. "all" shows active habits before archived ones. */
export function filterHabits(
  habits: Habit[],
  search: string,
  statusFilter: HabitStatusFilter
): Habit[] {
  const normalized = search.trim().toLowerCase();

  const filtered = habits.filter((habit) => {
    if (statusFilter === "active" && habit.archived) return false;
    if (statusFilter === "archived" && !habit.archived) return false;

    if (normalized.length > 0) {
      const nameMatch = habit.name.toLowerCase().includes(normalized);
      const descriptionMatch = habit.description
        .toLowerCase()
        .includes(normalized);
      if (!nameMatch && !descriptionMatch) return false;
    }

    return true;
  });

  if (statusFilter !== "all") {
    return filtered;
  }

  return [...filtered].sort((a, b) => {
    if (a.archived !== b.archived) return a.archived ? 1 : -1;
    const createdDiff = a.createdAt.localeCompare(b.createdAt);
    if (createdDiff !== 0) return createdDiff;
    return a.name.localeCompare(b.name);
  });
}
