import type { ISODateString, Locale, TimeString } from "@/types/domain";
import {
  JALALI_MONTH_NAMES_FA,
  gregorianToJalali,
} from "@/lib/dates/jalali";

export interface ParsedISODate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export function parseISODate(isoDate: ISODateString): ParsedISODate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  // Verify calendar validity without timezone shift using local Date constructor
  const probe = new Date(year, month - 1, day);
  if (
    probe.getFullYear() !== year ||
    probe.getMonth() !== month - 1 ||
    probe.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

export function toLocalDate(isoDate: ISODateString): Date | null {
  const parsed = parseISODate(isoDate);
  if (!parsed) return null;
  return new Date(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0, 0);
}

export function formatISODateFromDate(date: Date): ISODateString {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getTodayISODate(now: Date = new Date()): ISODateString {
  return formatISODateFromDate(now);
}

const PERSIAN_WEEKDAY_NAMES_FA = [
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
  "شنبه",
] as const;

let persianIntlSupported: boolean | null = null;

function supportsPersianCalendarIntl(): boolean {
  if (persianIntlSupported !== null) {
    return persianIntlSupported;
  }
  try {
    const formatted = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(new Date(2026, 2, 21, 12, 0, 0));
    persianIntlSupported = formatted.includes("۱۴۰۵");
  } catch {
    persianIntlSupported = false;
  }
  return persianIntlSupported;
}

function formatPersianLocalizedDate(
  isoDate: ISODateString,
  localDate: Date,
  style: "short" | "medium" | "long" | "full"
): string {
  const parsed = parseISODate(isoDate);
  if (!parsed) return isoDate;

  if (supportsPersianCalendarIntl()) {
    const localeTag = "fa-IR-u-ca-persian";
    if (style === "short") {
      return new Intl.DateTimeFormat(localeTag, {
        year: "numeric",
        month: "numeric",
        day: "numeric",
      }).format(localDate);
    }

    const parts = new Intl.DateTimeFormat(localeTag, {
      ...(style === "full" ? { weekday: "long" as const } : {}),
      year: "numeric",
      month: "long",
      day: "numeric",
    }).formatToParts(localDate);
    const weekday = parts.find((part) => part.type === "weekday")?.value;
    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;

    // Some ICU builds order Persian parts as "year month day, weekday".
    // Reassemble into natural Persian order while keeping locale data.
    if (year && month && day) {
      if (style === "full" && weekday) {
        return `${weekday} ${day} ${month} ${year}`;
      }
      return `${day} ${month} ${year}`;
    }
  }

  // Verified fallback if browser ICU lacks Persian calendar extension.
  const j = gregorianToJalali(parsed.year, parsed.month, parsed.day);
  const numFmt = new Intl.NumberFormat("fa-IR", { useGrouping: false });
  const monthName = JALALI_MONTH_NAMES_FA[j.month - 1] ?? "";
  const yearText = numFmt.format(j.year);

  if (style === "short") {
    return `${yearText}/${numFmt.format(j.month)}/${numFmt.format(j.day)}`;
  }

  const dateText = `${numFmt.format(j.day)} ${monthName} ${yearText}`;
  if (style === "full") {
    const weekday = PERSIAN_WEEKDAY_NAMES_FA[localDate.getDay()] ?? "";
    return `${weekday} ${dateText}`;
  }
  return dateText;
}

export function formatLocalizedDate(
  isoDate: ISODateString,
  locale: Locale,
  style: "short" | "medium" | "long" | "full" = "medium"
): string {
  const localDate = toLocalDate(isoDate);
  if (!localDate) return isoDate;

  if (locale === "fa") {
    return formatPersianLocalizedDate(isoDate, localDate, style);
  }

  const options: Intl.DateTimeFormatOptions =
    style === "short"
      ? { year: "numeric", month: "numeric", day: "numeric" }
      : style === "full"
        ? {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          }
        : style === "long"
          ? { year: "numeric", month: "long", day: "numeric" }
          : { year: "numeric", month: "short", day: "numeric" };

  return new Intl.DateTimeFormat("en-US", options).format(localDate);
}

export function formatLocalizedMonthYear(
  isoDate: ISODateString,
  locale: Locale
): string {
  const localDate = toLocalDate(isoDate);
  if (!localDate) return isoDate;

  if (locale === "fa") {
    if (supportsPersianCalendarIntl()) {
      const parts = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        month: "long",
        year: "numeric",
      }).formatToParts(localDate);
      const month = parts.find((part) => part.type === "month")?.value;
      const year = parts.find((part) => part.type === "year")?.value;
      if (month && year) {
        return `${month} ${year}`;
      }
    }

    const parsed = parseISODate(isoDate);
    if (!parsed) return isoDate;
    const j = gregorianToJalali(parsed.year, parsed.month, parsed.day);
    const monthName = JALALI_MONTH_NAMES_FA[j.month - 1] ?? "";
    const yearText = new Intl.NumberFormat("fa-IR", {
      useGrouping: false,
    }).format(j.year);
    return `${monthName} ${yearText}`;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(localDate);
}

export function formatLocalizedTime(
  time: TimeString,
  locale: Locale
): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) return time;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const probe = new Date(2026, 0, 1, hours, minutes, 0);

  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    hour: locale === "en" ? "numeric" : "2-digit",
    minute: "2-digit",
    hour12: locale === "en",
    ...(locale === "fa" ? { hourCycle: "h23" as const } : {}),
  }).format(probe);
}

export function formatLocalizedTimestamp(
  timestamp: string,
  locale: Locale
): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;

  const localeTag = locale === "fa" ? "fa-IR-u-ca-persian" : "en-US";
  return new Intl.DateTimeFormat(localeTag, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
