"use client";

import { ArrowRight, CalendarClock } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  DashboardWidgetCard,
  WidgetActionLink,
} from "@/components/dashboard/dashboard-widget-card";
import { DirectionalIcon } from "@/components/shared/directional-icon";
import {
  formatEventDateRange,
  formatEventTimeRange,
} from "@/features/calendar/calendar-display";
import { DASHBOARD_EVENT_HORIZON_DAYS } from "@/features/dashboard/dashboard-logic";
import { formatLocalizedDate, formatLocalizedTime } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import type { CalendarEvent, Task } from "@/types/domain";

export interface UpcomingWidgetProps {
  deadlines: Task[];
  scheduledTasks: Task[];
  events: CalendarEvent[];
}

const MAX_ITEMS_PER_SECTION = 4;

export function UpcomingWidget({
  deadlines,
  scheduledTasks,
  events,
}: UpcomingWidgetProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.overview.upcoming;

  return (
    <DashboardWidgetCard
      id="upcoming"
      action={<WidgetActionLink href="/tasks">{copy.openTasks}</WidgetActionLink>}
    >
      <div className="space-y-6">
        <section aria-labelledby="dashboard-deadlines-heading">
          <SectionHeading id="dashboard-deadlines-heading" tone="accent">
            {copy.deadlinesHeading}
          </SectionHeading>
          {deadlines.length === 0 ? (
            <EmptyLine>{copy.noDeadlines}</EmptyLine>
          ) : (
            <ul className="-mx-2 divide-y divide-border/60">
              {deadlines.slice(0, MAX_ITEMS_PER_SECTION).map((task) => (
                <li key={task.id}>
                  <Link
                    href="/tasks"
                    className="group flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-surface-subtle/70"
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                      />
                      <span
                        className="truncate text-[13.5px] font-semibold text-ink transition-colors group-hover:text-accent"
                        dir="auto"
                      >
                        {task.title}
                      </span>
                    </span>
                    {task.dueDate ? (
                      <span className="shrink-0 rounded-lg bg-surface-subtle px-2 py-1 text-[11px] font-semibold text-ink-secondary">
                        {formatLocalizedDate(task.dueDate, locale, "medium")}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="dashboard-scheduled-heading">
          <SectionHeading id="dashboard-scheduled-heading" tone="neutral">
            {copy.scheduledHeading}
          </SectionHeading>
          {scheduledTasks.length === 0 ? (
            <EmptyLine>{copy.noScheduled}</EmptyLine>
          ) : (
            <ul className="-mx-2 divide-y divide-border/60">
              {scheduledTasks
                .slice(0, MAX_ITEMS_PER_SECTION)
                .map((task) => (
                  <li key={task.id}>
                    <Link
                      href="/tasks"
                      className="group flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-surface-subtle/70"
                    >
                      <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-ink transition-colors group-hover:text-accent">
                        <span dir="auto">{task.title}</span>
                      </span>
                      {task.dueDate && task.scheduledTime ? (
                        <span className="shrink-0 rounded-lg bg-accent-soft px-2 py-1 text-[11px] font-semibold text-accent-soft-text">
                          {formatLocalizedDate(task.dueDate, locale, "medium")}
                          {" · "}
                          {formatLocalizedTime(task.scheduledTime, locale)}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="dashboard-events-heading">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SectionHeading id="dashboard-events-heading" tone="neutral">
                {copy.eventsHeading}
              </SectionHeading>
              <span className="mb-2 text-[11px] text-ink-muted">
                {formatMessage(copy.horizonLabel, {
                  days: formatNumber(DASHBOARD_EVENT_HORIZON_DAYS, locale),
                })}
              </span>
            </div>
            <Link
              href="/calendar"
              className="group/link mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-accent transition-colors hover:text-accent-hover"
            >
              <span>{copy.openCalendar}</span>
              <DirectionalIcon
                icon={ArrowRight}
                className="h-3.5 w-3.5 transition-transform duration-200 ltr:group-hover/link:translate-x-0.5 rtl:group-hover/link:-translate-x-0.5"
              />
            </Link>
          </div>
          {events.length === 0 ? (
            <EmptyLine>{copy.noEvents}</EmptyLine>
          ) : (
            <ul className="-mx-2 space-y-0.5">
              {events.slice(0, MAX_ITEMS_PER_SECTION).map((event) => {
                const timeLabel = formatEventTimeRange(
                  event,
                  locale,
                  t.pages.calendar.entry.allDay
                );
                const palette = ACCENT_COLOR_STYLES[event.color];
                return (
                  <li key={event.id}>
                    <Link
                      href="/calendar"
                      className="group flex items-start gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-surface-subtle/70"
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]",
                          palette.softBg,
                          palette.text
                        )}
                      >
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className="block truncate text-[13.5px] font-semibold text-ink transition-colors group-hover:text-accent"
                          dir="auto"
                        >
                          {event.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-ink-muted">
                          {formatEventDateRange(event, locale)}
                          {timeLabel ? ` · ${timeLabel}` : ""}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </DashboardWidgetCard>
  );
}

function SectionHeading({
  id,
  tone,
  children,
}: {
  id: string;
  tone: "accent" | "neutral";
  children: ReactNode;
}) {
  return (
    <h3 id={id} className="eyebrow mb-2 flex items-center gap-2 text-[10.5px]">
      <span
        aria-hidden="true"
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          tone === "accent" ? "bg-accent" : "bg-ink-muted/60"
        )}
      />
      <span>{children}</span>
    </h3>
  );
}

function EmptyLine({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl bg-surface-subtle/50 px-3 py-2.5 text-xs text-ink-secondary">
      {children}
    </p>
  );
}
