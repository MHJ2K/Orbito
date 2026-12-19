import { describe, expect, it } from "vitest";
import {
  formatLocalizedDate,
  formatLocalizedTime,
  parseISODate,
} from "@/lib/dates/format";
import {
  getJalaliMonthLength,
  gregorianToJalali,
  isJalaliLeapYear,
  jalaliToGregorian,
} from "@/lib/dates/jalali";

describe("Jalali calendar conversion", () => {
  it("matches known Nowruz and leap-year boundary dates", () => {
    expect(gregorianToJalali(2024, 3, 20)).toEqual({
      year: 1403,
      month: 1,
      day: 1,
    });
    expect(gregorianToJalali(2025, 3, 20)).toEqual({
      year: 1403,
      month: 12,
      day: 30,
    });
    expect(gregorianToJalali(2025, 3, 21)).toEqual({
      year: 1404,
      month: 1,
      day: 1,
    });
    expect(gregorianToJalali(2026, 3, 21)).toEqual({
      year: 1405,
      month: 1,
      day: 1,
    });
    expect(gregorianToJalali(2026, 12, 18)).toEqual({
      year: 1405,
      month: 9,
      day: 27,
    });
  });

  it("round-trips every day across a 4-year leap cycle cleanly", () => {
    const start = new Date(2024, 0, 1, 12, 0, 0);
    for (let i = 0; i < 1465; i += 1) {
      const current = new Date(start);
      current.setDate(start.getDate() + i);
      const gy = current.getFullYear();
      const gm = current.getMonth() + 1;
      const gd = current.getDate();

      const j = gregorianToJalali(gy, gm, gd);
      const gBack = jalaliToGregorian(j.year, j.month, j.day);
      expect(gBack).toEqual({ year: gy, month: gm, day: gd });
    }
  });

  it("computes Jalali leap years and month lengths accurately", () => {
    expect(isJalaliLeapYear(1403)).toBe(true);
    expect(isJalaliLeapYear(1404)).toBe(false);
    expect(getJalaliMonthLength(1403, 12)).toBe(30);
    expect(getJalaliMonthLength(1404, 12)).toBe(29);
    expect(getJalaliMonthLength(1405, 1)).toBe(31);
    expect(getJalaliMonthLength(1405, 7)).toBe(30);
  });
});

describe("ISO date parsing and locale formatting", () => {
  it("validates canonical YYYY-MM-DD dates and rejects invalid calendar dates", () => {
    expect(parseISODate("2026-12-18")).toEqual({
      year: 2026,
      month: 12,
      day: 18,
    });
    expect(parseISODate("2026-02-29")).toBeNull();
    expect(parseISODate("2024-02-29")).toEqual({
      year: 2024,
      month: 2,
      day: 29,
    });
    expect(parseISODate("invalid")).toBeNull();
  });

  it("formats the same canonical date in English Gregorian and Persian Jalali without shifting", () => {
    const enFormatted = formatLocalizedDate("2026-03-21", "en", "medium");
    const faFormatted = formatLocalizedDate("2026-03-21", "fa", "medium");

    expect(enFormatted).toContain("2026");
    expect(enFormatted).toContain("21");
    expect(faFormatted).toContain("۱۴۰۵");
    expect(faFormatted).toContain("فروردین");
  });

  it("formats wall-clock time cleanly in both locales", () => {
    expect(formatLocalizedTime("09:30", "en")).toContain("9:30");
    expect(formatLocalizedTime("09:30", "fa")).toContain("۰۹:۳۰");
  });
});
