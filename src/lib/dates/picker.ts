import { addDays } from "date-fns";
import {
  formatISODateFromDate,
  getTodayISODate,
  parseISODate,
  toLocalDate,
} from "@/lib/dates/format";
import {
  JALALI_MONTH_NAMES_FA,
  gregorianToJalali,
  jalaliToGregorian,
} from "@/lib/dates/jalali";
import type { ISODateString, Locale, TimeString } from "@/types/domain";

export type TimePeriod = "AM" | "PM";

export interface DisplayYearMonth {
  year: number;
  /** 1-based month index (1..12). */
  month: number;
}

export interface QuickDatePreset {
  key: "today" | "tomorrow" | "nextWeek";
  isoDate: ISODateString;
  disabled: boolean;
}

const GREGORIAN_MONTH_NAMES_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const GREGORIAN_MONTH_NAMES_SHORT_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const HOURS_12: readonly number[] = [
  12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
];

export const HOURS_24: readonly number[] = Array.from(
  { length: 24 },
  (_, index) => index
);

/**
 * Normalizes any ISO date to the 1st day of its active calendar month so
 * stepping forward/backward by month never drifts on short months.
 */
export function getMonthFirstDayAnchor(
  isoDate: ISODateString,
  locale: Locale
): ISODateString {
  const parsed = parseISODate(isoDate);
  if (!parsed) return getTodayISODate();

  if (locale === "fa") {
    const j = gregorianToJalali(parsed.year, parsed.month, parsed.day);
    const g = jalaliToGregorian(j.year, j.month, 1);
    return formatISODateFromDate(new Date(g.year, g.month - 1, g.day, 12));
  }

  return formatISODateFromDate(new Date(parsed.year, parsed.month - 1, 1, 12));
}

export function getDisplayYearAndMonth(
  anchorISO: ISODateString,
  locale: Locale
): DisplayYearMonth {
  const parsed = parseISODate(anchorISO) ?? parseISODate(getTodayISODate())!;
  if (locale === "fa") {
    const j = gregorianToJalali(parsed.year, parsed.month, parsed.day);
    return { year: j.year, month: j.month };
  }
  return { year: parsed.year, month: parsed.month };
}

export function setDisplayYearAndMonth(
  year: number,
  month: number,
  locale: Locale
): ISODateString {
  const safeMonth = Math.min(12, Math.max(1, Math.trunc(month)));
  if (locale === "fa") {
    const safeYear = Math.min(1600, Math.max(1200, Math.trunc(year)));
    const g = jalaliToGregorian(safeYear, safeMonth, 1);
    return formatISODateFromDate(new Date(g.year, g.month - 1, g.day, 12));
  }
  const safeYear = Math.min(2200, Math.max(1900, Math.trunc(year)));
  return formatISODateFromDate(new Date(safeYear, safeMonth - 1, 1, 12));
}

export function getPickerMonthNames(
  locale: Locale,
  short = false
): readonly string[] {
  if (locale === "fa") return JALALI_MONTH_NAMES_FA;
  return short ? GREGORIAN_MONTH_NAMES_SHORT_EN : GREGORIAN_MONTH_NAMES_EN;
}

export function isDateDisabled(
  isoDate: ISODateString,
  minDate?: ISODateString,
  maxDate?: ISODateString
): boolean {
  if (minDate && isoDate < minDate) return true;
  if (maxDate && isoDate > maxDate) return true;
  return false;
}

export function getQuickDatePresets(
  todayISO: ISODateString = getTodayISODate(),
  minDate?: ISODateString,
  maxDate?: ISODateString
): QuickDatePreset[] {
  const todayDate = toLocalDate(todayISO) ?? new Date();
  const tomorrowISO = formatISODateFromDate(addDays(todayDate, 1));
  const nextWeekISO = formatISODateFromDate(addDays(todayDate, 7));

  return [
    {
      key: "today",
      isoDate: todayISO,
      disabled: isDateDisabled(todayISO, minDate, maxDate),
    },
    {
      key: "tomorrow",
      isoDate: tomorrowISO,
      disabled: isDateDisabled(tomorrowISO, minDate, maxDate),
    },
    {
      key: "nextWeek",
      isoDate: nextWeekISO,
      disabled: isDateDisabled(nextWeekISO, minDate, maxDate),
    },
  ];
}

export function parseTime24(
  value: string
): { hour24: number; minute: number } | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return { hour24: Number(match[1]), minute: Number(match[2]) };
}

export function formatTime24(hour24: number, minute: number): TimeString {
  const safeHour = Math.min(23, Math.max(0, Math.trunc(hour24)));
  const safeMinute = Math.min(59, Math.max(0, Math.trunc(minute)));
  return `${String(safeHour).padStart(2, "0")}:${String(safeMinute).padStart(2, "0")}`;
}

export function to12HourParts(hour24: number): {
  hour12: number;
  period: TimePeriod;
} {
  const safe = ((Math.trunc(hour24) % 24) + 24) % 24;
  if (safe === 0) return { hour12: 12, period: "AM" };
  if (safe < 12) return { hour12: safe, period: "AM" };
  if (safe === 12) return { hour12: 12, period: "PM" };
  return { hour12: safe - 12, period: "PM" };
}

export function to24Hour(hour12: number, period: TimePeriod): number {
  const safe = Math.min(12, Math.max(1, Math.trunc(hour12)));
  if (period === "AM") return safe === 12 ? 0 : safe;
  return safe === 12 ? 12 : safe + 12;
}

export function getMinuteOptions(
  step: 1 | 5,
  currentMinute?: number | null
): number[] {
  if (step === 1) {
    return Array.from({ length: 60 }, (_, index) => index);
  }
  const base = Array.from({ length: 12 }, (_, index) => index * 5);
  if (
    currentMinute !== undefined &&
    currentMinute !== null &&
    currentMinute >= 0 &&
    currentMinute <= 59 &&
    currentMinute % 5 !== 0
  ) {
    return [...base, currentMinute].sort((a, b) => a - b);
  }
  return base;
}

export function getCurrentTime24(now: Date = new Date()): TimeString {
  return formatTime24(now.getHours(), now.getMinutes());
}

export function formatPickerNumber(
  value: number,
  locale: Locale,
  padLength = 0
): string {
  const formatted = new Intl.NumberFormat(locale === "fa" ? "fa-IR" : "en-US", {
    useGrouping: false,
    minimumIntegerDigits: padLength > 0 ? padLength : undefined,
  }).format(value);
  return formatted;
}
