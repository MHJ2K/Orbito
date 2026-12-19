"use client";

import { useMemo } from "react";
import { CalendarEntryChip } from "@/components/calendar/calendar-entry-item";
import {
  getCalendarEntriesByDate,
  getMonthGrid,
  getWeekdayOrder,
} from "@/features/calendar/calendar-logic";
import {
  formatLocalizedDate,
  getTodayISODate,
} from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import type {
  CalendarEvent,
  ISODateString,
  Task,
} from "@/types/domain";

export interface CalendarMonthViewProps {
  anchorISO: ISODateString;
  tasks: Task[];
  events: CalendarEvent[];
  doneTaskIds: ReadonlySet<string>;
  onEditEvent: (event: CalendarEvent) => void;
  onToggleTask: (task: Task) => void;
  onOpenDay: (dateISO: ISODateString) => void;
}

const MAX_VISIBLE_ENTRIES = 3;
const MAX_MOBILE_DOTS = 4;

export function CalendarMonthView({
  anchorISO,
  tasks,
  events,
  doneTaskIds,
  onEditEvent,
  onToggleTask,
  onOpenDay,
}: CalendarMonthViewProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.calendar;
  const todayISO = getTodayISODate();

  const grid = useMemo(
    () => getMonthGrid(anchorISO, locale, todayISO),
    [anchorISO, locale, todayISO]
  );
  const weekdayOrder = useMemo(() => getWeekdayOrder(locale), [locale]);
  const entriesByDate = useMemo(
    () =>
      getCalendarEntriesByDate(
        grid.cells.map((cell) => cell.isoDate),
        tasks,
        events
      ),
    [grid.cells, tasks, events]
  );

  return (
    <section
      aria-label={copy.monthRegionLabel}
      className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card"
    >
      <div
        className="grid grid-cols-7 border-b border-border/70 bg-surface-subtle/50"
        aria-hidden="true"
      >
        {weekdayOrder.map((dayIndex) => (
          <div
            key={dayIndex}
            className="eyebrow px-1 py-3 text-center text-[10px] text-ink-secondary"
          >
            {t.pages.tasks.weekdayShort[dayIndex]}
          </div>
        ))}
      </div>

      <ol className="grid grid-cols-7 gap-px bg-border/60">
        {grid.cells.map((cell) => {
          const entries = entriesByDate.get(cell.isoDate) ?? [];
          const visibleEntries = entries.slice(0, MAX_VISIBLE_ENTRIES);
          const hiddenCount = entries.length - visibleEntries.length;
          const mobileEntries = entries.slice(0, MAX_MOBILE_DOTS);
          const mobileOverflow = entries.length - mobileEntries.length;

          return (
            <li
              key={cell.isoDate}
              className={cn(
                "relative min-h-[5.25rem] min-w-0 p-1.5 transition-colors sm:min-h-[8.25rem] sm:p-2.5 lg:min-h-[9rem]",
                cell.isToday
                  ? "bg-accent-soft/70"
                  : cell.inCurrentMonth
                    ? "bg-surface"
                    : "bg-surface-subtle/35"
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => onOpenDay(cell.isoDate)}
                  aria-label={formatMessage(copy.entry.viewDayAria, {
                    date: formatLocalizedDate(cell.isoDate, locale, "full"),
                  })}
                  aria-current={cell.isToday ? "date" : undefined}
                  className={cn(
                    "inline-flex h-8 w-8 items-center justify-center rounded-full text-[12.5px] font-semibold transition-[background-color,color,transform] duration-200 active:scale-90",
                    cell.isToday
                      ? "bg-accent text-accent-foreground shadow-accent hover:bg-accent-hover"
                      : "hover:bg-surface-hover",
                    !cell.isToday &&
                      (cell.inCurrentMonth
                        ? "text-ink"
                        : "text-ink-muted/80")
                  )}
                >
                  {formatNumber(cell.dayNumber, locale)}
                </button>
              </div>

              <div className="mt-1.5 hidden space-y-1 sm:block">
                {visibleEntries.map((entry) => (
                  <CalendarEntryChip
                    key={entry.key}
                    entry={entry}
                    doneTaskIds={doneTaskIds}
                    onEditEvent={onEditEvent}
                    onToggleTask={onToggleTask}
                  />
                ))}
                {hiddenCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => onOpenDay(cell.isoDate)}
                    className="w-full rounded-lg px-2 py-1 text-start text-[11px] font-semibold text-ink-secondary transition-colors hover:bg-surface/70 hover:text-accent"
                  >
                    {formatMessage(copy.moreItems, {
                      count: formatNumber(hiddenCount, locale),
                    })}
                  </button>
                ) : null}
              </div>

              <div
                className="mt-2.5 flex flex-wrap items-center justify-center gap-1 sm:hidden"
                aria-hidden="true"
              >
                {mobileEntries.map((entry) => (
                  <span
                    key={entry.key}
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      entry.kind === "event"
                        ? ACCENT_COLOR_STYLES[entry.event.color].dot
                        : "bg-accent"
                    )}
                  />
                ))}
                {mobileOverflow > 0 ? (
                  <span className="text-[9px] font-semibold leading-none text-ink-muted">
                    +{formatNumber(mobileOverflow, locale)}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
