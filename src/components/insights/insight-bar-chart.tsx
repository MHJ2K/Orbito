"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getChartTickLabel,
  type DailyInsightPoint,
  type InsightRangeDays,
} from "@/features/insights/insight-logic";
import { formatLocalizedDate } from "@/lib/dates/format";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import type { Direction, Locale } from "@/types/domain";

interface ChartDatum extends DailyInsightPoint {
  tickLabel: string;
  fullLabel: string;
}

interface ChartTooltipPayloadItem {
  payload?: ChartDatum;
}

interface InsightChartTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<ChartTooltipPayloadItem>;
  locale: Locale;
  template: string;
}

function InsightChartTooltip({
  active,
  payload,
  locale,
  template,
}: InsightChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div
      dir={locale === "fa" ? "rtl" : "ltr"}
      className="rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-start text-xs shadow-lift"
    >
      <p className="font-semibold text-ink">{point.fullLabel}</p>
      <p className="mt-0.5 text-ink-secondary">
        {formatMessage(template, {
          count: formatNumber(point.count, locale),
        })}
      </p>
    </div>
  );
}

export interface InsightBarChartProps {
  points: DailyInsightPoint[];
  locale: Locale;
  direction: Direction;
  rangeDays: InsightRangeDays;
  weekdayShort: readonly string[];
  barColor: "accent" | "success";
  tooltipTemplate: string;
  tableCaption: string;
  dateColumnLabel: string;
  countColumnLabel: string;
}

export function InsightBarChart({
  points,
  locale,
  direction,
  rangeDays,
  weekdayShort,
  barColor,
  tooltipTemplate,
  tableCaption,
  dateColumnLabel,
  countColumnLabel,
}: InsightBarChartProps) {
  const isRtl = direction === "rtl";
  const chartData: ChartDatum[] = points.map((point) => ({
    ...point,
    tickLabel: getChartTickLabel(point.date, locale, rangeDays, weekdayShort),
    fullLabel: formatLocalizedDate(point.date, locale, "medium"),
  }));

  return (
    <div className="min-w-0">
      <div dir="ltr" aria-hidden="true" className="h-64 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart
            data={chartData}
            margin={{ top: 12, right: 8, bottom: 0, left: isRtl ? 8 : 0 }}
          >
            <CartesianGrid
              vertical={false}
              stroke="var(--border-subtle)"
              strokeDasharray="4 6"
            />
            <XAxis
              dataKey="tickLabel"
              reversed={isRtl}
              interval={rangeDays === 7 ? 0 : 4}
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              tick={{ fill: "var(--text-muted)", fontSize: 11 }}
            />
            <YAxis
              allowDecimals={false}
              width={32}
              orientation={isRtl ? "right" : "left"}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--text-muted)", fontSize: 11 }}
              tickFormatter={(value: number) => formatNumber(value, locale)}
            />
            <Tooltip
              cursor={{ fill: "var(--bg-surface-subtle)", opacity: 0.55 }}
              wrapperStyle={{ outline: "none" }}
              content={
                <InsightChartTooltip locale={locale} template={tooltipTemplate} />
              }
            />
            <Bar
              dataKey="count"
              fill={
                barColor === "success"
                  ? "var(--status-success)"
                  : "var(--accent-primary)"
              }
              radius={[6, 6, 2, 2]}
              maxBarSize={24}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <table className="sr-only">
        <caption>{tableCaption}</caption>
        <thead>
          <tr>
            <th scope="col">{dateColumnLabel}</th>
            <th scope="col">{countColumnLabel}</th>
          </tr>
        </thead>
        <tbody>
          {chartData.map((point) => (
            <tr key={point.date}>
              <th scope="row">{point.fullLabel}</th>
              <td>{formatNumber(point.count, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
