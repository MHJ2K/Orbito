"use client";

import { Flame } from "lucide-react";
import Link from "next/link";
import { HabitIconView } from "@/components/habits/habit-icon-view";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { HabitInsightRow } from "@/features/insights/insight-logic";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import type { TranslationDictionary } from "@/lib/i18n/types";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import type { Locale } from "@/types/domain";

export interface InsightHabitConsistencyCardProps {
  rows: HabitInsightRow[];
  locale: Locale;
  copy: TranslationDictionary["pages"]["insights"];
}

export function InsightHabitConsistencyCard({
  rows,
  locale,
  copy,
}: InsightHabitConsistencyCardProps) {
  const sectionCopy = copy.habitConsistency;

  return (
    <Card aria-labelledby="insights-habit-consistency-heading">
      <CardHeader>
        <CardTitle id="insights-habit-consistency-heading">
          {sectionCopy.title}
        </CardTitle>
        <CardDescription>{sectionCopy.description}</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-strong/60 bg-surface-subtle/40 px-4 py-10 text-center">
            <p className="font-display text-base font-semibold text-ink">
              {sectionCopy.emptyTitle}
            </p>
            <p className="mx-auto mt-1 max-w-xs text-[13px] leading-relaxed text-ink-secondary">
              {sectionCopy.emptyDescription}
            </p>
            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link href="/habits">{sectionCopy.action}</Link>
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {rows.map((row) => {
              const countText = formatNumber(row.checkInsInRange, locale);
              const checkInsLabel = formatMessage(
                row.checkInsInRange === 1
                  ? sectionCopy.checkInsInRangeOne
                  : sectionCopy.checkInsInRangeOther,
                { count: countText }
              );
              const streakLabel =
                row.currentStreak > 0
                  ? formatMessage(sectionCopy.streakDays, {
                      count: formatNumber(row.currentStreak, locale),
                    })
                  : sectionCopy.noStreak;
              const palette = ACCENT_COLOR_STYLES[row.habit.color];

              return (
                <li
                  key={row.habit.id}
                  className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      palette.softBg,
                      palette.text
                    )}
                  >
                    <HabitIconView
                      iconKey={row.habit.icon}
                      className="h-4.5 w-4.5"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {row.habit.name}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {checkInsLabel} · {streakLabel}
                    </p>
                  </div>
                  {row.currentStreak > 0 ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warning-soft px-2.5 py-1 text-xs font-bold text-warning">
                      <Flame className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>{formatNumber(row.currentStreak, locale)}</span>
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
