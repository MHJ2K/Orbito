"use client";

import { CalendarClock, Plus } from "lucide-react";
import { useMemo } from "react";
import { CalendarEntryRow } from "@/components/calendar/calendar-entry-item";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  CALENDAR_AGENDA_DAYS,
  getAgendaDates,
  getCalendarEntriesByDate,
} from "@/features/calendar/calendar-logic";
import { formatLocalizedDate, getTodayISODate } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import type { CalendarEvent, ISODateString, Task } from "@/types/domain";

export interface CalendarAgendaViewProps {
  anchorISO: ISODateString;
  tasks: Task[];
  events: CalendarEvent[];
  doneTaskIds: ReadonlySet<string>;
  onEditEvent: (event: CalendarEvent) => void;
  onToggleTask: (task: Task) => void;
  onOpenDay: (dateISO: ISODateString) => void;
  onCreateEvent: () => void;
}

export function CalendarAgendaView({
  anchorISO,
  tasks,
  events,
  doneTaskIds,
  onEditEvent,
  onToggleTask,
  onOpenDay,
  onCreateEvent,
}: CalendarAgendaViewProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.calendar;
  const todayISO = getTodayISODate();

  const dates = useMemo(() => getAgendaDates(anchorISO), [anchorISO]);
  const groups = useMemo(() => {
    const entriesByDate = getCalendarEntriesByDate(dates, tasks, events);
    return dates
      .map((dateISO) => ({
        dateISO,
        entries: entriesByDate.get(dateISO) ?? [],
      }))
      .filter((group) => group.entries.length > 0);
  }, [dates, tasks, events]);

  return (
    <section aria-label={copy.agendaRegionLabel} className="space-y-4">
      <span className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink-secondary shadow-card">
        <CalendarClock className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
        {formatMessage(copy.agendaRangeLabel, {
          days: formatNumber(CALENDAR_AGENDA_DAYS, locale),
        })}
      </span>

      {groups.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={copy.agendaEmptyTitle}
          description={copy.agendaEmptyDescription}
          action={
            <Button onClick={onCreateEvent}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.newEvent}</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <section
              key={group.dateISO}
              aria-labelledby={`agenda-heading-${group.dateISO}`}
              className="space-y-2"
            >
              <div className="flex flex-wrap items-center gap-2 px-1">
                <h2
                  id={`agenda-heading-${group.dateISO}`}
                  className="font-display text-base font-semibold tracking-tight text-ink"
                >
                  <button
                    type="button"
                    onClick={() => onOpenDay(group.dateISO)}
                    aria-label={formatMessage(copy.entry.viewDayAria, {
                      date: formatLocalizedDate(
                        group.dateISO,
                        locale,
                        "full"
                      ),
                    })}
                    className="text-start transition-colors hover:text-accent"
                  >
                    {formatLocalizedDate(group.dateISO, locale, "full")}
                  </button>
                </h2>
                {group.dateISO === todayISO ? (
                  <Badge variant="accent">{t.common.today}</Badge>
                ) : null}
                <Badge variant="neutral">
                  {formatNumber(group.entries.length, locale)}
                </Badge>
              </div>

              <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
                {group.entries.map((entry) => (
                  <li key={entry.key}>
                    <CalendarEntryRow
                      entry={entry}
                      doneTaskIds={doneTaskIds}
                      onEditEvent={onEditEvent}
                      onToggleTask={onToggleTask}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
