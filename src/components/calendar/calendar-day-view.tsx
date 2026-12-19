"use client";

import { CalendarDays, Plus } from "lucide-react";
import { CalendarEntryRow } from "@/components/calendar/calendar-entry-item";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getCalendarEntriesForDate } from "@/features/calendar/calendar-logic";
import { useLocale } from "@/lib/i18n/context";
import type { CalendarEvent, ISODateString, Task } from "@/types/domain";

export interface CalendarDayViewProps {
  dateISO: ISODateString;
  tasks: Task[];
  events: CalendarEvent[];
  doneTaskIds: ReadonlySet<string>;
  onEditEvent: (event: CalendarEvent) => void;
  onToggleTask: (task: Task) => void;
  onCreateEvent: () => void;
}

export function CalendarDayView({
  dateISO,
  tasks,
  events,
  doneTaskIds,
  onEditEvent,
  onToggleTask,
  onCreateEvent,
}: CalendarDayViewProps) {
  const { dictionary: t } = useLocale();
  const copy = t.pages.calendar;
  const entries = getCalendarEntriesForDate(dateISO, tasks, events);

  return (
    <section aria-label={copy.dayRegionLabel}>
      {entries.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={copy.dayEmptyTitle}
          description={copy.dayEmptyDescription}
          action={
            <Button onClick={onCreateEvent}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.newEvent}</span>
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
          {entries.map((entry) => (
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
      )}
    </section>
  );
}
