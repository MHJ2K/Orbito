import { formatLocalizedDate, formatLocalizedTime } from "@/lib/dates/format";
import type { CalendarEvent, Locale } from "@/types/domain";

export function formatEventTimeRange(
  event: Pick<
    CalendarEvent,
    "allDay" | "startDate" | "endDate" | "startTime" | "endTime"
  >,
  locale: Locale,
  allDayLabel: string
): string {
  if (event.allDay) return allDayLabel;

  const parts: string[] = [];
  if (event.startTime) {
    parts.push(formatLocalizedTime(event.startTime, locale));
  }
  if (event.endTime && event.endTime !== event.startTime) {
    parts.push(formatLocalizedTime(event.endTime, locale));
  }
  return parts.join(" – ");
}

export function formatEventDateRange(
  event: Pick<CalendarEvent, "startDate" | "endDate">,
  locale: Locale
): string {
  if (event.endDate === event.startDate) {
    return formatLocalizedDate(event.startDate, locale, "medium");
  }
  return `${formatLocalizedDate(event.startDate, locale, "medium")} – ${formatLocalizedDate(event.endDate, locale, "medium")}`;
}
