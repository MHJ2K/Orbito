import { describe, expect, it } from "vitest";
import {
  CALENDAR_AGENDA_DAYS,
  eventOccursOnDate,
  eventOverlapsRange,
  getAgendaDates,
  getCalendarEntriesByDate,
  getCalendarEntriesForDate,
  getMonthGrid,
  getWeekDates,
  getWeekStartDay,
  getWeekdayOrder,
  shiftCalendarAnchor,
} from "@/features/calendar/calendar-logic";
import type { CalendarEvent, ISODateString, Task } from "@/types/domain";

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

function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: "e-1",
    title: "Event",
    description: "",
    allDay: false,
    startDate: "2026-12-18",
    endDate: "2026-12-18",
    startTime: "09:00",
    endTime: "10:00",
    color: "indigo",
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("Calendar locale week rules", () => {
  it("starts English weeks on Sunday and Persian weeks on Saturday", () => {
    expect(getWeekStartDay("en")).toBe(0);
    expect(getWeekStartDay("fa")).toBe(6);
    expect(getWeekdayOrder("en")).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(getWeekdayOrder("fa")).toEqual([6, 0, 1, 2, 3, 4, 5]);
  });

  it("returns locale-aware week date ranges for the anchor", () => {
    expect(getWeekDates("2026-12-18", "en")).toEqual([
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
    ]);
    expect(getWeekDates("2026-12-18", "fa")).toEqual([
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
    ]);
    expect(getWeekDates("2026-12-12", "fa")[0]).toBe("2026-12-12");
    expect(getWeekDates("not-a-date", "en")).toEqual([]);
  });
});

describe("Calendar month grids", () => {
  it("builds a Gregorian month grid starting on Sunday", () => {
    const grid = getMonthGrid("2026-12-18", "en", "2026-12-18");

    expect(grid.weekStartDay).toBe(0);
    expect(grid.cells).toHaveLength(35);
    expect(grid.cells[0]).toEqual({
      isoDate: "2026-11-29",
      dayNumber: 29,
      inCurrentMonth: false,
      isToday: false,
    });
    expect(grid.cells.find((cell) => cell.isoDate === "2026-12-01")).toEqual({
      isoDate: "2026-12-01",
      dayNumber: 1,
      inCurrentMonth: true,
      isToday: false,
    });
    expect(grid.cells.find((cell) => cell.isoDate === "2026-12-18")).toEqual({
      isoDate: "2026-12-18",
      dayNumber: 18,
      inCurrentMonth: true,
      isToday: true,
    });
    expect(grid.cells[grid.cells.length - 1]?.isoDate).toBe("2027-01-02");
  });

  it("builds a Jalali month grid with Saturday week start and Jalali day numbers", () => {
    const grid = getMonthGrid("2026-12-18", "fa", "2026-12-18");

    expect(grid.weekStartDay).toBe(6);
    expect(grid.cells).toHaveLength(35);
    expect(grid.cells[0]).toEqual({
      isoDate: "2026-11-21",
      dayNumber: 30,
      inCurrentMonth: false,
      isToday: false,
    });
    expect(grid.cells.find((cell) => cell.isoDate === "2026-11-22")).toEqual({
      isoDate: "2026-11-22",
      dayNumber: 1,
      inCurrentMonth: true,
      isToday: false,
    });
    expect(grid.cells.find((cell) => cell.isoDate === "2026-12-18")).toEqual({
      isoDate: "2026-12-18",
      dayNumber: 27,
      inCurrentMonth: true,
      isToday: true,
    });
    expect(grid.cells[grid.cells.length - 1]?.isoDate).toBe("2026-12-25");
  });

  it("returns an empty grid for an invalid anchor date", () => {
    const grid = getMonthGrid("bad-date", "en", "2026-12-18");
    expect(grid.cells).toEqual([]);
    expect(grid.weekStartDay).toBe(0);
  });
});

describe("Calendar agenda dates", () => {
  it("lists consecutive days from the anchor", () => {
    const dates = getAgendaDates("2026-12-18");

    expect(dates).toHaveLength(CALENDAR_AGENDA_DAYS);
    expect(dates[0]).toBe("2026-12-18");
    expect(dates[dates.length - 1]).toBe("2027-01-16");
    expect(getAgendaDates("2026-12-18", 0)).toEqual(["2026-12-18"]);
    expect(getAgendaDates("2026-12-18", 3)).toEqual([
      "2026-12-18",
      "2026-12-19",
      "2026-12-20",
    ]);
    expect(getAgendaDates("bad-date")).toEqual([]);
  });
});

describe("Calendar period navigation", () => {
  it("shifts anchors by day, week, and agenda span", () => {
    expect(shiftCalendarAnchor("2026-12-18", "day", 1, "en")).toBe(
      "2026-12-19"
    );
    expect(shiftCalendarAnchor("2026-12-18", "day", -1, "fa")).toBe(
      "2026-12-17"
    );
    expect(shiftCalendarAnchor("2026-12-18", "week", 1, "en")).toBe(
      "2026-12-25"
    );
    expect(shiftCalendarAnchor("2026-12-18", "week", -1, "fa")).toBe(
      "2026-12-11"
    );
    expect(shiftCalendarAnchor("2026-12-18", "agenda", 1, "en")).toBe(
      "2027-01-17"
    );
    expect(shiftCalendarAnchor("2026-12-18", "agenda", -1, "en")).toBe(
      "2026-11-18"
    );
  });

  it("shifts Gregorian months with end-of-month clamping", () => {
    expect(shiftCalendarAnchor("2026-12-18", "month", 1, "en")).toBe(
      "2027-01-18"
    );
    expect(shiftCalendarAnchor("2026-12-18", "month", -1, "en")).toBe(
      "2026-11-18"
    );
    expect(shiftCalendarAnchor("2027-01-31", "month", 1, "en")).toBe(
      "2027-02-28"
    );
  });

  it("shifts Jalali months in Persian mode and clamps month lengths", () => {
    expect(shiftCalendarAnchor("2026-12-18", "month", 1, "fa")).toBe(
      "2027-01-17"
    );
    expect(shiftCalendarAnchor("2026-12-18", "month", -1, "fa")).toBe(
      "2026-11-18"
    );
    // Shahrivar 31 (1405/06/31) moves to Mehr 30 (1405/07/30).
    expect(shiftCalendarAnchor("2026-09-22", "month", 1, "fa")).toBe(
      "2026-10-22"
    );
  });

  it("leaves invalid anchors or zero deltas unchanged", () => {
    expect(shiftCalendarAnchor("bad-date", "month", 1, "en")).toBe("bad-date");
    expect(shiftCalendarAnchor("2026-12-18", "month", 0, "en")).toBe(
      "2026-12-18"
    );
  });
});

describe("Calendar event ranges", () => {
  it("checks single-day and multi-day event occurrence", () => {
    const single = { startDate: "2026-12-18", endDate: "2026-12-18" };
    expect(eventOccursOnDate(single, "2026-12-18")).toBe(true);
    expect(eventOccursOnDate(single, "2026-12-19")).toBe(false);

    const multi = { startDate: "2026-12-17", endDate: "2026-12-19" };
    expect(eventOccursOnDate(multi, "2026-12-16")).toBe(false);
    expect(eventOccursOnDate(multi, "2026-12-17")).toBe(true);
    expect(eventOccursOnDate(multi, "2026-12-18")).toBe(true);
    expect(eventOccursOnDate(multi, "2026-12-19")).toBe(true);
    expect(eventOccursOnDate(multi, "2026-12-20")).toBe(false);

    const invalid = { startDate: "2026-12-20", endDate: "2026-12-18" };
    expect(eventOccursOnDate(invalid, "2026-12-19")).toBe(false);
  });

  it("checks overlap with inclusive ranges", () => {
    const multi = { startDate: "2026-12-17", endDate: "2026-12-19" };

    expect(eventOverlapsRange(multi, "2026-12-19", "2026-12-25")).toBe(true);
    expect(eventOverlapsRange(multi, "2026-12-20", "2026-12-25")).toBe(false);
    expect(eventOverlapsRange(multi, "2026-12-01", "2026-12-17")).toBe(true);
    expect(
      eventOverlapsRange(
        { startDate: "2026-12-20", endDate: "2026-12-18" },
        "2026-12-01",
        "2026-12-31"
      )
    ).toBe(false);
  });
});

describe("Calendar entries for a date", () => {
  const events: CalendarEvent[] = [
    makeEvent({
      id: "e-allday",
      title: "Holiday",
      allDay: true,
      startDate: "2026-12-18",
      endDate: "2026-12-18",
      startTime: null,
      endTime: null,
    }),
    makeEvent({
      id: "e-multi",
      title: "Conference",
      startDate: "2026-12-17",
      endDate: "2026-12-19",
      startTime: "09:00",
      endTime: "17:00",
    }),
    makeEvent({
      id: "e-standup",
      title: "Standup",
      startTime: "08:30",
      endTime: "09:00",
    }),
    makeEvent({
      id: "e-review",
      title: "Review",
      startTime: "10:00",
      endTime: "11:00",
    }),
  ];

  const tasks: Task[] = [
    makeTask({
      id: "t-timed",
      title: "Submit report",
      dueDate: "2026-12-18",
      scheduledTime: "08:30",
    }),
    makeTask({
      id: "t-deadline",
      title: "File taxes",
      dueDate: "2026-12-18",
    }),
    makeTask({
      id: "t-done",
      title: "Plan sprint",
      status: "done",
      dueDate: "2026-12-18",
      scheduledTime: "10:00",
      completedAt: "2026-12-18T11:00:00.000Z",
    }),
    makeTask({
      id: "t-other",
      title: "Tomorrow task",
      dueDate: "2026-12-19",
    }),
  ];

  it("merges, sorts, and dedupes events and tasks for a date", () => {
    const entries = getCalendarEntriesForDate("2026-12-18", tasks, events);

    expect(entries.map((entry) => entry.key)).toEqual([
      "event:e-multi:2026-12-18",
      "event:e-allday:2026-12-18",
      "event:e-standup:2026-12-18",
      "task:t-timed:2026-12-18",
      "event:e-review:2026-12-18",
      "task:t-done:2026-12-18",
      "task:t-deadline:2026-12-18",
    ]);
    expect(entries.map((entry) => entry.sortTime)).toEqual([
      "00:00",
      "00:00",
      "08:30",
      "08:30",
      "10:00",
      "10:00",
      "24:00",
    ]);
    expect(
      entries.find((entry) => entry.id === "e-multi")?.sortTime
    ).toBe("00:00");
  });

  it("uses the event start time on its first day and sorts multi-day continuations at midnight", () => {
    const startDay = getCalendarEntriesForDate("2026-12-17", tasks, events);
    expect(startDay.map((entry) => entry.id)).toEqual(["e-multi"]);
    expect(startDay[0]?.sortTime).toBe("09:00");

    const continuation = getCalendarEntriesForDate(
      "2026-12-19",
      tasks,
      events
    );
    expect(continuation.map((entry) => entry.id)).toEqual([
      "e-multi",
      "t-other",
    ]);
    expect(continuation[0]?.sortTime).toBe("00:00");
  });

  it("builds a map of entries for each requested date", () => {
    const map = getCalendarEntriesByDate(
      ["2026-12-18", "2026-12-20"] as ISODateString[],
      tasks,
      events
    );

    expect(map.get("2026-12-18")).toHaveLength(7);
    expect(map.get("2026-12-20")).toEqual([]);
  });
});
