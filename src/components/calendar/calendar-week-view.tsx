"use client";

import { useMemo } from "react";
import { CalendarEntryRow } from "@/components/calendar/calendar-entry-item";
import { Badge } from "@/components/ui/badge";
import {
  getCalendarEntriesByDate,
  getWeekDates,
} from "@/features/calendar/calendar-logic";
import {
  formatLocalizedDate,
  getTodayISODate,
  toLocalDate,
} from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/formatters";
import { cn } from "@/lib/utils/cn";
import type {
  CalendarEvent,
  ISODateString,
  Task,
} from "@/types/domain";

export interface CalendarWeekViewProps {
  anchorISO: ISODateString;
  tasks: Task[];
  events: CalendarEvent[];
  doneTaskIds: ReadonlySet<string>;
  onEditEvent: (event: CalendarEvent) => void;
  onToggleTask: (task: Task) => void;
  onOpenDay: (dateISO: ISODateString) => void;
}

export function CalendarWeekView({
  anchorISO,
  tasks,
  events,
  doneTaskIds,
  onEditEvent,
  onToggleTask,
  onOpenDay,
}: CalendarWeekViewProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.calendar;
  const todayISO = getTodayISODate();

  const dates = useMemo(
    () => getWeekDates(anchorISO, locale),
    [anchorISO, locale]
  );
  const entriesByDate = useMemo(
    () => getCalendarEntriesByDate(dates, tasks, events),
    [dates, tasks, events]
  );

  return (
    <section aria-label={copy.weekRegionLabel}>
      <ol className="grid gap-3 lg:grid-cols-7">
        {dates.map((dateISO) => {
          const entries = entriesByDate.get(dateISO) ?? [];
          const localDate = toLocalDate(dateISO);
          const isToday = dateISO === todayISO;
          const weekdayShort = localDate
            ? t.pages.tasks.weekdayShort[localDate.getDay()]
            : "";

          return (
            <li
              key={dateISO}
              className={cn(
                "flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-surface shadow-card transition-[border-color,box-shadow] duration-200",
                isToday
                  ? "border-accent/70 shadow-[0_0_0_1px_var(--accent-primary),var(--elevation-card)]"
                  : "border-border"
              )}
            >
              <button
                type="button"
                onClick={() => onOpenDay(dateISO)}
                aria-label={formatMessage(copy.entry.viewDayAria, {
                  date: formatLocalizedDate(dateISO, locale, "full"),
                })}
                className={cn(
                  "block w-full border-b border-border/70 px-3.5 py-3 text-start transition-colors hover:bg-surface-subtle/60",
                  isToday && "bg-accent-soft/70"
                )}
              >
                <span
                  className="eyebrow flex items-center justify-between gap-1 text-[10px]"
                  aria-hidden="true"
                >
                  <span>{weekdayShort}</span>
                  {isToday ? (
                    <Badge variant="accent">{t.common.today}</Badge>
                  ) : null}
                </span>
                <span
                  className="mt-1.5 block truncate font-display text-sm font-semibold tracking-tight text-ink"
                  aria-hidden="true"
                >
                  {formatLocalizedDate(dateISO, locale, "medium")}
                </span>
              </button>

              {entries.length === 0 ? (
                <p className="m-3 rounded-xl border border-dashed border-border/80 px-3 py-4 text-center text-[11px] text-ink-muted">
                  {copy.noItems}
                </p>
              ) : (
                <ul className="divide-y divide-border/60">
                  {entries.map((entry) => (
                    <li key={entry.key}>
                      <CalendarEntryRow
                        entry={entry}
                        doneTaskIds={doneTaskIds}
                        dense
                        onEditEvent={onEditEvent}
                        onToggleTask={onToggleTask}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
