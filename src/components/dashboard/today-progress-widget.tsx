"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { DirectionalIcon } from "@/components/shared/directional-icon";
import type { TodayProgressSummary } from "@/features/dashboard/dashboard-logic";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage, formatNumber, formatPercent } from "@/lib/i18n/formatters";
import { cn } from "@/lib/utils/cn";

export interface TodayProgressWidgetProps {
  progress: TodayProgressSummary;
}

const RING_RADIUS = 52;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function TodayProgressWidget({ progress }: TodayProgressWidgetProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.overview.progress;
  const widgetTitle = t.pages.overview.widgetLabels.today_progress.title;
  const hasItems = progress.total > 0;
  const percentage = progress.percentage ?? 0;
  const dashOffset = RING_CIRCUMFERENCE * (1 - percentage / 100);

  const stats = [
    {
      key: "completedToday",
      label: copy.completedToday,
      value: progress.completedToday,
      tone: "text-inverse-ink",
    },
    {
      key: "overdueOpen",
      label: copy.overdueOpen,
      value: progress.overdueOpen,
      tone: progress.overdueOpen > 0 ? "text-inverse-accent" : "text-inverse-ink",
    },
    {
      key: "remaining",
      label: copy.remaining,
      value: progress.remaining,
      tone: "text-inverse-ink",
    },
  ];

  return (
    <section
      aria-labelledby="widget-today_progress-title"
      className="relative isolate overflow-hidden rounded-[26px] bg-inverse p-6 text-inverse-ink shadow-lift sm:p-8"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 400 400"
        fill="none"
        className="pointer-events-none absolute -end-24 -top-32 -z-0 h-[380px] w-[380px] text-inverse-accent opacity-[0.55] sm:-end-16 sm:-top-28 sm:h-[440px] sm:w-[440px]"
      >
        <circle cx="200" cy="200" r="190" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
        <circle cx="200" cy="200" r="142" stroke="currentColor" strokeOpacity="0.38" strokeWidth="1" strokeDasharray="3 7" />
        <ellipse cx="200" cy="200" rx="186" ry="84" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.2" transform="rotate(-26 200 200)" />
        <ellipse cx="200" cy="200" rx="160" ry="72" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" transform="rotate(32 200 200)" />
        <circle cx="333" cy="112" r="6" fill="currentColor" />
      </svg>

      <div className="relative z-10 grid gap-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-10">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-inverse-accent-soft text-inverse-accent">
              <span
                aria-hidden="true"
                className="block h-2.5 w-2.5 rounded-full border-2 border-current"
              />
            </span>
            <h2
              id="widget-today_progress-title"
              className="text-[13px] font-semibold text-inverse-muted"
            >
              {widgetTitle}
            </h2>
          </div>

          <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-2">
            <span className="font-display text-[3.4rem] font-semibold leading-[0.9] tracking-[-0.06em] sm:text-[4.25rem]">
              {hasItems ? formatPercent(percentage, locale) : "—"}
            </span>
            <p className="max-w-xs pb-1 text-[13px] leading-relaxed text-inverse-muted">
              {hasItems
                ? formatMessage(copy.summary, {
                    completed: formatNumber(progress.completed, locale),
                    total: formatNumber(progress.total, locale),
                  })
                : copy.noTasksToday}
            </p>
          </div>

          <dl className="mt-7 grid max-w-lg grid-cols-3">
            {stats.map((stat) => (
              <div
                key={stat.key}
                className="min-w-0 border-s border-inverse-line px-4 first:border-s-0 first:ps-0 sm:px-6"
              >
                <dt className="text-[11px] leading-snug text-inverse-muted">
                  {stat.label}
                </dt>
                <dd
                  className={cn(
                    "mt-1 font-display text-2xl font-semibold leading-none tracking-tight",
                    stat.tone
                  )}
                >
                  {formatNumber(stat.value, locale)}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div className="relative h-32 w-32 shrink-0 sm:h-40 sm:w-40">
            <svg
              viewBox="0 0 140 140"
              className="h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="70"
                cy="70"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--inverse-line)"
                strokeWidth="9"
              />
              <circle
                cx="70"
                cy="70"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--inverse-accent)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={hasItems ? dashOffset : RING_CIRCUMFERENCE}
                className="transition-[stroke-dashoffset] duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-[1.75rem] font-semibold leading-none tracking-tight sm:text-[2rem]">
                {formatNumber(progress.completed, locale)}
              </span>
              <span className="mt-1 text-[11px] font-medium text-inverse-muted">
                / {formatNumber(progress.total, locale)}
              </span>
            </div>
          </div>

          <Link
            href="/tasks"
            className="group inline-flex h-10 items-center gap-2 rounded-full bg-inverse-ink px-4 text-xs font-bold text-inverse transition-[transform,opacity] duration-200 hover:-translate-y-0.5 hover:opacity-90"
          >
            <span>{copy.openTasks}</span>
            <DirectionalIcon
              icon={ArrowRight}
              className="h-3.5 w-3.5 transition-transform duration-200 ltr:group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
