"use client";

import {
  Archive,
  Check,
  Edit3,
  Flame,
  MoreHorizontal,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { HabitIconView } from "@/components/habits/habit-icon-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { formatHabitFrequency } from "@/features/habits/habit-display";
import {
  calculateCurrentStreak,
  getHabitWeekCompletionCount,
  getHabitWeekDates,
  isHabitCompletedOnDate,
  isHabitScheduledOnDate,
} from "@/features/habits/habit-logic";
import { formatLocalizedDate, toLocalDate } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import type { Habit, HabitCompletion, ISODateString } from "@/types/domain";

export interface HabitCardProps {
  habit: Habit;
  completions: HabitCompletion[];
  todayISO: ISODateString;
  pendingKeys: ReadonlySet<string>;
  onToggleDate: (habit: Habit, dateISO: ISODateString) => void;
  onEdit: (habit: Habit) => void;
  onToggleArchive: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
}

export function HabitCard({
  habit,
  completions,
  todayISO,
  pendingKeys,
  onToggleDate,
  onEdit,
  onToggleArchive,
  onDelete,
}: HabitCardProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.habits;
  const colorStyle = ACCENT_COLOR_STYLES[habit.color];

  const completedToday = isHabitCompletedOnDate(
    habit.id,
    completions,
    todayISO
  );
  const scheduledToday = isHabitScheduledOnDate(habit, todayISO);
  const currentStreak = calculateCurrentStreak(habit, completions, todayISO);
  const weekDates = getHabitWeekDates(todayISO);
  const weekCount = getHabitWeekCompletionCount(
    habit.id,
    completions,
    todayISO
  );
  const todayKey = `${habit.id}:${todayISO}`;

  return (
    <article className="group flex h-full flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-card transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-lift">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105",
              colorStyle.softBg,
              colorStyle.text
            )}
          >
            <HabitIconView iconKey={habit.icon} className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3
              className="truncate font-display text-[17px] font-semibold leading-tight tracking-[-0.02em] text-ink"
              dir="auto"
            >
              {habit.name}
            </h3>
            <p className="mt-1 truncate text-[11.5px] font-medium text-ink-muted">
              {formatHabitFrequency(habit, t, locale)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {habit.archived ? (
            <Badge variant="neutral">{copy.archivedBadge}</Badge>
          ) : null}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={formatMessage(copy.moreActionsAria, {
                  name: habit.name,
                })}
                className="h-8 w-8 rounded-lg text-ink-muted"
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => onEdit(habit)}>
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.common.edit}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onToggleArchive(habit)}>
                {habit.archived ? (
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {habit.archived ? copy.restoreAction : copy.archiveAction}
                </span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => onDelete(habit)}
                className="text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.deleteAction}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {habit.description ? (
        <p
          className="line-clamp-2 text-[13px] leading-relaxed text-ink-secondary"
          dir="auto"
        >
          {habit.description}
        </p>
      ) : null}

      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2.5 rounded-xl px-3.5 py-3 transition-colors duration-300",
          completedToday && scheduledToday && !habit.archived
            ? "bg-success-soft"
            : "bg-surface-subtle/60"
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <Checkbox
            id={`habit-today-${habit.id}`}
            checked={completedToday}
            disabled={
              habit.archived || !scheduledToday || pendingKeys.has(todayKey)
            }
            onCheckedChange={() => onToggleDate(habit, todayISO)}
            aria-label={formatMessage(copy.toggleTodayAria, {
              name: habit.name,
            })}
          />
          <Label
            htmlFor={`habit-today-${habit.id}`}
            className={cn(
              "text-xs font-semibold",
              habit.archived || !scheduledToday
                ? "cursor-default text-ink-muted"
                : completedToday
                  ? "cursor-pointer text-success"
                  : "cursor-pointer text-ink"
            )}
          >
            {habit.archived
              ? copy.archivedBadge
              : !scheduledToday
                ? copy.notScheduledToday
                : completedToday
                  ? copy.completedToday
                  : copy.scheduledToday}
          </Label>
        </div>

        {!habit.archived ? (
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold",
              currentStreak > 0
                ? "bg-warning-soft text-warning"
                : "text-ink-muted"
            )}
          >
            <Flame
              className={cn(
                "h-3.5 w-3.5 shrink-0",
                currentStreak > 0 && "fill-current"
              )}
              aria-hidden="true"
            />
            <span>
              {currentStreak > 0
                ? formatMessage(copy.streakDays, {
                    count: formatNumber(currentStreak, locale),
                  })
                : copy.noStreak}
            </span>
          </span>
        ) : null}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
          <span className="font-medium">{copy.weekHeading}</span>
          {habit.frequency.type === "weekly_target" ? (
            <span className="font-semibold text-ink-secondary">
              {formatMessage(copy.weekProgress, {
                count: formatNumber(weekCount, locale),
                target: formatNumber(habit.frequency.targetPerWeek, locale),
              })}
            </span>
          ) : null}
        </div>

        <div
          role="group"
          aria-label={formatMessage(copy.weekStripLabel, {
            name: habit.name,
          })}
          className="grid grid-cols-7 gap-1.5"
        >
          {weekDates.map((dateISO) => {
            const localDate = toLocalDate(dateISO);
            const dayIndex = localDate ? localDate.getDay() : 0;
            const isFuture = dateISO > todayISO;
            const scheduled = isHabitScheduledOnDate(habit, dateISO);
            const completed = isHabitCompletedOnDate(
              habit.id,
              completions,
              dateISO
            );
            const cellPending = pendingKeys.has(`${habit.id}:${dateISO}`);
            const disabled =
              habit.archived || isFuture || !scheduled || cellPending;
            const dateLabel = formatLocalizedDate(dateISO, locale, "medium");

            const ariaLabel = habit.archived
              ? formatMessage(copy.archivedDayAria, {
                  name: habit.name,
                  date: dateLabel,
                })
              : isFuture
                ? formatMessage(copy.dayFutureAria, {
                    name: habit.name,
                    date: dateLabel,
                  })
                : !scheduled
                  ? formatMessage(copy.dayNotScheduledAria, {
                      name: habit.name,
                      date: dateLabel,
                    })
                  : formatMessage(copy.toggleDateAria, {
                      name: habit.name,
                      date: dateLabel,
                    });

            return (
              <button
                key={dateISO}
                type="button"
                disabled={disabled}
                aria-pressed={completed}
                aria-label={ariaLabel}
                onClick={() => onToggleDate(habit, dateISO)}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2 text-[10px] font-semibold transition-[background-color,border-color,transform,box-shadow] duration-200",
                  disabled
                    ? "cursor-default border-transparent text-ink-muted/70"
                    : "border-border/70 bg-surface-subtle/30 text-ink-secondary hover:-translate-y-0.5 hover:border-border-strong hover:bg-surface",
                  !disabled && completed && "border-success/25 bg-success-soft text-success",
                  dateISO === todayISO &&
                    !habit.archived &&
                    "border-accent/60 shadow-[0_0_0_2px_var(--accent-soft)]"
                )}
              >
                <span aria-hidden="true" className="leading-none">
                  {t.pages.tasks.weekdayShort[dayIndex] ?? ""}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full border transition-colors",
                    completed
                      ? "border-success bg-success text-surface"
                      : scheduled && !isFuture && !habit.archived
                        ? "border-border-strong bg-surface"
                        : "border-border/70 bg-transparent"
                  )}
                >
                  {completed ? <Check className="h-3 w-3 stroke-[3]" /> : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </article>
  );
}
