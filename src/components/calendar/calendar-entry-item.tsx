"use client";

import { CalendarClock, Clock, Pencil } from "lucide-react";
import Link from "next/link";
import { PriorityBadge } from "@/components/tasks/priority-badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  formatEventDateRange,
  formatEventTimeRange,
} from "@/features/calendar/calendar-display";
import type { CalendarEntry } from "@/features/calendar/calendar-logic";
import { formatLocalizedTime } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/formatters";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import type { CalendarEvent, Task } from "@/types/domain";

interface EntryActionProps {
  doneTaskIds: ReadonlySet<string>;
  onEditEvent: (event: CalendarEvent) => void;
  onToggleTask: (task: Task) => void;
}

export interface CalendarEntryRowProps extends EntryActionProps {
  entry: CalendarEntry;
  dense?: boolean;
}

export function CalendarEntryRow({
  entry,
  doneTaskIds,
  onEditEvent,
  onToggleTask,
  dense = false,
}: CalendarEntryRowProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.calendar.entry;

  if (entry.kind === "event") {
    const event = entry.event;
    const palette = ACCENT_COLOR_STYLES[event.color];
    const timeLabel = formatEventTimeRange(event, locale, copy.allDay);
    const isMultiDay = event.endDate !== event.startDate;

    return (
      <div
        className={cn(
          "group flex items-start gap-3 transition-colors hover:bg-surface-subtle/40",
          dense ? "px-2.5 py-2.5" : "px-4 py-3.5"
        )}
      >
        <span
          className={cn(
            "mt-0.5 flex shrink-0 items-center justify-center rounded-[10px]",
            palette.softBg,
            palette.text,
            dense ? "h-6 w-6 rounded-lg" : "h-8 w-8"
          )}
        >
          <CalendarClock
            className={dense ? "h-3 w-3" : "h-4 w-4"}
            aria-hidden="true"
          />
        </span>
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "font-semibold leading-snug text-ink",
              dense ? "text-xs" : "text-sm"
            )}
          >
            <span className="break-words" dir="auto">
              {event.title}
            </span>
          </p>
          {!dense && event.description ? (
            <p
              className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary"
              dir="auto"
            >
              {event.description}
            </p>
          ) : null}
          {timeLabel || isMultiDay ? (
            <p
              className={cn(
                "mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-ink-muted",
                dense ? "text-[10.5px]" : "text-xs"
              )}
            >
              {timeLabel ? <span>{timeLabel}</span> : null}
              {isMultiDay ? (
                <>
                  {timeLabel ? (
                    <span aria-hidden="true" className="opacity-50">
                      ·
                    </span>
                  ) : null}
                  <span>{formatEventDateRange(event, locale)}</span>
                </>
              ) : null}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => onEditEvent(event)}
          aria-label={formatMessage(copy.editEventAria, {
            title: event.title,
          })}
          className={cn(
            "inline-flex shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface hover:text-ink hover:shadow-card",
            dense ? "h-6 w-6" : "h-8 w-8"
          )}
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const task = entry.task;
  const isDone = doneTaskIds.has(task.id);

  return (
    <div
      className={cn(
        "group flex items-start gap-3 transition-colors hover:bg-surface-subtle/40",
        dense ? "px-2.5 py-2.5" : "px-4 py-3.5",
        isDone && "opacity-75"
      )}
    >
      <Checkbox
        checked={isDone}
        onCheckedChange={() => onToggleTask(task)}
        aria-label={formatMessage(
          isDone ? copy.reopenTaskAria : copy.completeTaskAria,
          { title: task.title }
        )}
        className={cn("shrink-0", dense ? "mt-0.5 h-3.5 w-3.5 rounded-[5px]" : "mt-0.5")}
      />
      <div className="min-w-0 flex-1">
        <Link
          href="/tasks"
          className={cn(
            "block font-semibold text-ink transition-colors hover:text-accent",
            dense ? "text-xs leading-snug" : "text-sm"
          )}
        >
          <span
            className={cn("break-words", isDone && "text-ink-muted line-through")}
            dir="auto"
          >
            {task.title}
          </span>
        </Link>
        <div
          className={cn(
            "mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-muted",
            dense ? "text-[10.5px]" : "text-xs"
          )}
        >
          {task.scheduledTime ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{formatLocalizedTime(task.scheduledTime, locale)}</span>
            </span>
          ) : (
            <span>{copy.dueLabel}</span>
          )}
          {!dense ? <PriorityBadge priority={task.priority} /> : null}
        </div>
      </div>
    </div>
  );
}

export interface CalendarEntryChipProps extends EntryActionProps {
  entry: CalendarEntry;
}

export function CalendarEntryChip({
  entry,
  doneTaskIds,
  onEditEvent,
  onToggleTask,
}: CalendarEntryChipProps) {
  const { dictionary: t } = useLocale();
  const copy = t.pages.calendar.entry;

  if (entry.kind === "event") {
    const event = entry.event;
    const palette = ACCENT_COLOR_STYLES[event.color];
    return (
      <button
        type="button"
        onClick={() => onEditEvent(event)}
        aria-label={formatMessage(copy.editEventAria, {
          title: event.title,
        })}
        className={cn(
          "flex w-full min-w-0 items-center gap-1.5 rounded-lg px-2 py-1 text-start text-[11px] font-semibold leading-tight transition-[opacity,transform] duration-150 hover:opacity-85 active:scale-[0.985]",
          palette.softBg,
          palette.text
        )}
      >
        <span
          className={cn("h-1.5 w-1.5 shrink-0 rounded-full", palette.dot)}
          aria-hidden="true"
        />
        <span className="truncate" dir="auto">
          {event.title}
        </span>
      </button>
    );
  }

  const task = entry.task;
  const isDone = doneTaskIds.has(task.id);
  return (
    <div className="flex min-w-0 items-center gap-1.5 rounded-lg px-1.5 py-1 transition-colors hover:bg-surface-subtle/70">
      <Checkbox
        checked={isDone}
        onCheckedChange={() => onToggleTask(task)}
        aria-label={formatMessage(
          isDone ? copy.reopenTaskAria : copy.completeTaskAria,
          { title: task.title }
        )}
        className="h-3.5 w-3.5 shrink-0 rounded-[5px]"
      />
      <Link
        href="/tasks"
        dir="auto"
        className={cn(
          "min-w-0 flex-1 truncate text-[11.5px] font-medium leading-tight text-ink transition-colors hover:text-accent",
          isDone && "text-ink-muted line-through"
        )}
      >
        {task.title}
      </Link>
    </div>
  );
}
