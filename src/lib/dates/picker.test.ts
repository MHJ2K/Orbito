import { describe, expect, it } from "vitest";
import {
  formatPickerNumber,
  formatTime24,
  getDisplayYearAndMonth,
  getMinuteOptions,
  getMonthFirstDayAnchor,
  getPickerMonthNames,
  getQuickDatePresets,
  isDateDisabled,
  parseTime24,
  setDisplayYearAndMonth,
  to12HourParts,
  to24Hour,
} from "@/lib/dates/picker";
import { formatLocalizedTime } from "@/lib/dates/format";

describe("Date & time picker utilities", () => {
  it("resolves Gregorian and Jalali month/year anchors without date drift", () => {
    // 2026-12-19 is Azar 28, 1405 in Jalali.
    expect(getDisplayYearAndMonth("2026-12-19", "en")).toEqual({
      year: 2026,
      month: 12,
    });
    expect(getDisplayYearAndMonth("2026-12-19", "fa")).toEqual({
      year: 1405,
      month: 9,
    });

    expect(getMonthFirstDayAnchor("2026-12-19", "en")).toBe("2026-12-01");
    // 1 Azar 1405 = 2026-11-22.
    expect(getMonthFirstDayAnchor("2026-12-19", "fa")).toBe("2026-11-22");

    // 1 Farvardin 1405 = 2026-03-21.
    expect(setDisplayYearAndMonth(1405, 1, "fa")).toBe("2026-03-21");
    expect(setDisplayYearAndMonth(2027, 2, "en")).toBe("2027-02-01");
  });

  it("provides localized month names and enforces min/max boundaries", () => {
    expect(getPickerMonthNames("en", true)[0]).toBe("Jan");
    expect(getPickerMonthNames("fa", true)[0]).toBe("فروردین");

    expect(isDateDisabled("2026-12-18", "2026-12-19")).toBe(true);
    expect(isDateDisabled("2026-12-19", "2026-12-19")).toBe(false);
    expect(isDateDisabled("2026-12-25", "2026-12-19", "2026-12-24")).toBe(true);

    const presets = getQuickDatePresets(
      "2026-12-19",
      "2026-12-20",
      "2026-12-25"
    );
    expect(presets).toEqual([
      { key: "today", isoDate: "2026-12-19", disabled: true },
      { key: "tomorrow", isoDate: "2026-12-20", disabled: false },
      { key: "nextWeek", isoDate: "2026-12-26", disabled: true },
    ]);
  });

  it("converts cleanly between 12h AM/PM and canonical 24h storage strings", () => {
    expect(parseTime24("00:05")).toEqual({ hour24: 0, minute: 5 });
    expect(parseTime24("24:00")).toBeNull();
    expect(formatTime24(9, 5)).toBe("09:05");

    expect(to12HourParts(0)).toEqual({ hour12: 12, period: "AM" });
    expect(to12HourParts(9)).toEqual({ hour12: 9, period: "AM" });
    expect(to12HourParts(12)).toEqual({ hour12: 12, period: "PM" });
    expect(to12HourParts(14)).toEqual({ hour12: 2, period: "PM" });

    expect(to24Hour(12, "AM")).toBe(0);
    expect(to24Hour(9, "AM")).toBe(9);
    expect(to24Hour(12, "PM")).toBe(12);
    expect(to24Hour(2, "PM")).toBe(14);
  });

  it("formats English 12-hour and Persian 24-hour times consistently", () => {
    expect(formatLocalizedTime("00:05", "en")).toBe("12:05 AM");
    expect(formatLocalizedTime("14:30", "en")).toBe("2:30 PM");
    expect(formatLocalizedTime("00:05", "fa")).toBe("۰۰:۰۵");
    expect(formatLocalizedTime("14:30", "fa")).toBe("۱۴:۳۰");

    expect(formatPickerNumber(5, "fa", 2)).toBe("۰۵");
    expect(formatPickerNumber(5, "en", 2)).toBe("05");
  });

  it("keeps non-multiple-of-5 minutes selectable in 5-minute mode", () => {
    expect(getMinuteOptions(5, 17)).toEqual([
      0, 5, 10, 15, 17, 20, 25, 30, 35, 40, 45, 50, 55,
    ]);
    expect(getMinuteOptions(1)).toHaveLength(60);
  });
});
