import { addDays, addMonths } from "date-fns";
import {
  formatISODateFromDate,
  getTodayISODate,
  parseISODate,
  toLocalDate,
} from "@/lib/dates/format";
import {
  getJalaliMonthLength,
  gregorianToJalali,
  jalaliToGregorian,
} from "@/lib/dates/jalali";
import type {
  CalendarEvent,
  ISODateString,
  Locale,
  Task,
} from "@/types/domain";

export type CalendarViewMode = "month" | "week" | "day" | "agenda";

export const CALENDAR_AGENDA_DAYS = 30;

export interface CalendarDayCell {
  isoDate: ISODateString;
  /** Day number in the active locale calendar (Gregorian for en, Jalali for fa). */
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export interface CalendarMonthGrid {
  cells: CalendarDayCell[];
  weekStartDay: number;
}

export interface CalendarDateRange {
  startISO: ISODateString;
  endISO: ISODateString;
}

export interface CalendarEventEntry {
  kind: "event";
  key: string;
  id: string;
  title: string;
  date: ISODateString;
  sortTime: string;
  event: CalendarEvent;
}

export interface CalendarTaskEntry {
  kind: "task";
  key: string;
  id: string;
  title: string;
  date: ISODateString;
  sortTime: string;
  task: Task;
}

export type CalendarEntry = CalendarEventEntry | CalendarTaskEntry;

/** 0 = Sunday … 6 = Saturday. Persian weeks begin on Saturday. */
export function getWeekStartDay(locale: Locale): number {
  return locale === "fa" ? 6 : 0;
}

export function getWeekdayOrder(locale: Locale): number[] {
  const start = getWeekStartDay(locale);
  return Array.from({ length: 7 }, (_, index) => (start + index) % 7);
}

function toISODate(date: Date): ISODateString {
  return formatISODateFromDate(date);
}

export function getMonthGrid(
  anchorISO: ISODateString,
  locale: Locale,
  todayISO: ISODateString = getTodayISODate()
): CalendarMonthGrid {
  const anchorDate = toLocalDate(anchorISO);
  const anchorParsed = parseISODate(anchorISO);
  const weekStartDay = getWeekStartDay(locale);

  if (!anchorDate || !anchorParsed) {
    return { cells: [], weekStartDay };
  }

  let gridStart: Date;
  let totalCells: number;
  let currentYear: number;
  let currentMonth: number;

  if (locale === "fa") {
    const anchorJalali = gregorianToJalali(
      anchorParsed.year,
      anchorParsed.month,
      anchorParsed.day
    );
    const firstGregorian = jalaliToGregorian(
      anchorJalali.year,
      anchorJalali.month,
      1
    );
    const firstDate = new Date(
      firstGregorian.year,
      firstGregorian.month - 1,
      firstGregorian.day,
      12,
      0,
      0,
      0
    );
    const offset = (firstDate.getDay() - weekStartDay + 7) % 7;
    const monthLength = getJalaliMonthLength(
      anchorJalali.year,
      anchorJalali.month
    );
    totalCells = Math.ceil((offset + monthLength) / 7) * 7;
    gridStart = addDays(firstDate, -offset);
    currentYear = anchorJalali.year;
    currentMonth = anchorJalali.month;
  } else {
    const monthStart = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth(),
      1,
      12,
      0,
      0,
      0
    );
    const offset = (monthStart.getDay() - weekStartDay + 7) % 7;
    const monthLength = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth() + 1,
      0,
      12,
      0,
      0,
      0
    ).getDate();
    totalCells = Math.ceil((offset + monthLength) / 7) * 7;
    gridStart = addDays(monthStart, -offset);
    currentYear = anchorDate.getFullYear();
    currentMonth = anchorDate.getMonth() + 1;
  }

  const cells: CalendarDayCell[] = [];
  for (let index = 0; index < totalCells; index += 1) {
    const date = addDays(gridStart, index);
    const isoDate = toISODate(date);

    if (locale === "fa") {
      const jalali = gregorianToJalali(
        date.getFullYear(),
        date.getMonth() + 1,
        date.getDate()
      );
      cells.push({
        isoDate,
        dayNumber: jalali.day,
        inCurrentMonth:
          jalali.year === currentYear && jalali.month === currentMonth,
        isToday: isoDate === todayISO,
      });
    } else {
      cells.push({
        isoDate,
        dayNumber: date.getDate(),
        inCurrentMonth:
          date.getFullYear() === currentYear &&
          date.getMonth() + 1 === currentMonth,
        isToday: isoDate === todayISO,
      });
    }
  }

  return { cells, weekStartDay };
}

export function getWeekDates(
  anchorISO: ISODateString,
  locale: Locale
): ISODateString[] {
  const anchorDate = toLocalDate(anchorISO);
  if (!anchorDate) return [];

  const weekStartDay = getWeekStartDay(locale);
  const offset = (anchorDate.getDay() - weekStartDay + 7) % 7;
  const start = addDays(anchorDate, -offset);

  return Array.from({ length: 7 }, (_, index) =>
    toISODate(addDays(start, index))
  );
}

export function getAgendaDates(
  anchorISO: ISODateString,
  days: number = CALENDAR_AGENDA_DAYS
): ISODateString[] {
  const anchorDate = toLocalDate(anchorISO);
  if (!anchorDate) return [];
  const safeDays = Math.max(1, Math.floor(days));
  return Array.from({ length: safeDays }, (_, index) =>
    toISODate(addDays(anchorDate, index))
  );
}

export function shiftCalendarAnchor(
  anchorISO: ISODateString,
  view: CalendarViewMode,
  delta: number,
  locale: Locale
): ISODateString {
  const anchorDate = toLocalDate(anchorISO);
  if (!anchorDate || delta === 0) return anchorISO;

  if (view === "day") {
    return toISODate(addDays(anchorDate, delta));
  }
  if (view === "week") {
    return toISODate(addDays(anchorDate, delta * 7));
  }
  if (view === "agenda") {
    return toISODate(addDays(anchorDate, delta * CALENDAR_AGENDA_DAYS));
  }

  if (locale !== "fa") {
    return toISODate(addMonths(anchorDate, delta));
  }

  const parsed = parseISODate(anchorISO);
  if (!parsed) return anchorISO;
  const jalali = gregorianToJalali(parsed.year, parsed.month, parsed.day);
  const monthIndex = jalali.year * 12 + (jalali.month - 1) + delta;
  const nextYear = Math.floor(monthIndex / 12);
  const nextMonth = monthIndex - nextYear * 12 + 1;
  const nextDay = Math.min(
    jalali.day,
    getJalaliMonthLength(nextYear, nextMonth)
  );
  const nextGregorian = jalaliToGregorian(nextYear, nextMonth, nextDay);
  return toISODate(
    new Date(nextGregorian.year, nextGregorian.month - 1, nextGregorian.day, 12)
  );
}

export function getCalendarPeriodRange(
  anchorISO: ISODateString,
  view: CalendarViewMode,
  locale: Locale
): CalendarDateRange {
  if (view === "day") {
    return { startISO: anchorISO, endISO: anchorISO };
  }
  if (view === "week") {
    const dates = getWeekDates(anchorISO, locale);
    return {
      startISO: dates[0] ?? anchorISO,
      endISO: dates[dates.length - 1] ?? anchorISO,
    };
  }
  if (view === "agenda") {
    const dates = getAgendaDates(anchorISO);
    return {
      startISO: dates[0] ?? anchorISO,
      endISO: dates[dates.length - 1] ?? anchorISO,
    };
  }
  const grid = getMonthGrid(anchorISO, locale);
  return {
    startISO: grid.cells[0]?.isoDate ?? anchorISO,
    endISO: grid.cells[grid.cells.length - 1]?.isoDate ?? anchorISO,
  };
}

export function eventOccursOnDate(
  event: Pick<CalendarEvent, "startDate" | "endDate">,
  dateISO: ISODateString
): boolean {
  if (event.endDate < event.startDate) return false;
  return event.startDate <= dateISO && dateISO <= event.endDate;
}

export function eventOverlapsRange(
  event: Pick<CalendarEvent, "startDate" | "endDate">,
  rangeStartISO: ISODateString,
  rangeEndISO: ISODateString
): boolean {
  if (event.endDate < event.startDate) return false;
  return event.startDate <= rangeEndISO && event.endDate >= rangeStartISO;
}

function compareCalendarEntries(
  a: CalendarEntry,
  b: CalendarEntry
): number {
  if (a.sortTime !== b.sortTime) {
    return a.sortTime.localeCompare(b.sortTime);
  }
  if (a.kind !== b.kind) {
    return a.kind === "event" ? -1 : 1;
  }
  return a.title.localeCompare(b.title);
}

export function getCalendarEntriesForDate(
  dateISO: ISODateString,
  tasks: Task[],
  events: CalendarEvent[]
): CalendarEntry[] {
  const entries: CalendarEntry[] = [];

  for (const event of events) {
    if (!eventOccursOnDate(event, dateISO)) continue;
    const startsToday = event.startDate === dateISO;
    const sortTime = event.allDay
      ? "00:00"
      : startsToday
        ? (event.startTime ?? "00:00")
        : "00:00";
    entries.push({
      kind: "event",
      key: `event:${event.id}:${dateISO}`,
      id: event.id,
      title: event.title,
      date: dateISO,
      sortTime,
      event,
    });
  }

  for (const task of tasks) {
    if (task.dueDate !== dateISO) continue;
    entries.push({
      kind: "task",
      key: `task:${task.id}:${dateISO}`,
      id: task.id,
      title: task.title,
      date: dateISO,
      // Timed tasks sort at their scheduled time; deadline-only tasks sort last.
      sortTime: task.scheduledTime ?? "24:00",
      task,
    });
  }

  entries.sort(compareCalendarEntries);
  return entries;
}

export function getCalendarEntriesByDate(
  dates: ISODateString[],
  tasks: Task[],
  events: CalendarEvent[]
): Map<ISODateString, CalendarEntry[]> {
  const map = new Map<ISODateString, CalendarEntry[]>();
  for (const date of dates) {
    map.set(date, getCalendarEntriesForDate(date, tasks, events));
  }
  return map;
}
