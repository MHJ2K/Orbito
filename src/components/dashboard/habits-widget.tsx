"use client";

import { Flame, Plus, Repeat } from "lucide-react";
import { DashboardWidgetCard } from "@/components/dashboard/dashboard-widget-card";
import { HabitIconView } from "@/components/habits/habit-icon-view";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import type { HabitSummaryItem } from "@/features/dashboard/dashboard-logic";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import type { Habit } from "@/types/domain";

export interface HabitsWidgetProps {
  items: HabitSummaryItem[];
  completedTodayCount: number;
  totalActive: number;
  onToggleHabit: (habit: Habit) => void;
  onCreateHabit: () => void;
}

export function HabitsWidget({
  items,
  completedTodayCount,
  totalActive,
  onToggleHabit,
  onCreateHabit,
}: HabitsWidgetProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.overview.habitsWidget;

  return (
    <DashboardWidgetCard id="habit_summary">
      {items.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title={copy.emptyTitle}
          description={copy.emptyDescription}
          action={
            <Button size="sm" onClick={onCreateHabit}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.createAction}</span>
            </Button>
          }
          className="border-0 bg-transparent px-2 py-8"
        />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-surface-subtle/50 px-3.5 py-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-success-soft font-display text-sm font-bold text-success">
              {formatNumber(completedTodayCount, locale)}
            </span>
            <p className="text-xs font-medium text-ink-secondary">
              {formatMessage(copy.summary, {
                completed: formatNumber(completedTodayCount, locale),
                total: formatNumber(totalActive, locale),
              })}
            </p>
          </div>
          <ul className="-mx-2 space-y-0.5">
            {items.map(({ habit, completedToday, currentStreak }) => {
              const palette = ACCENT_COLOR_STYLES[habit.color];
              return (
                <li
                  key={habit.id}
                  className="flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-surface-subtle/60"
                >
                  <Checkbox
                    checked={completedToday}
                    onCheckedChange={() => onToggleHabit(habit)}
                    aria-label={formatMessage(copy.toggleAria, {
                      name: habit.name,
                    })}
                  />
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                      palette.softBg,
                      palette.text
                    )}
                  >
                    <HabitIconView iconKey={habit.icon} className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "truncate text-[13.5px] font-semibold",
                        completedToday
                          ? "text-ink-muted line-through"
                          : "text-ink"
                      )}
                      dir="auto"
                    >
                      {habit.name}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-muted">
                      <Flame
                        className={cn(
                          "h-3 w-3 shrink-0",
                          currentStreak > 0 && "text-warning"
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
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </DashboardWidgetCard>
  );
}
