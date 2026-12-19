import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { DashboardWidgetIcon } from "@/components/dashboard/dashboard-widget-icon";
import { DirectionalIcon } from "@/components/shared/directional-icon";
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import { useTranslation } from "@/lib/i18n/context";
import { cn } from "@/lib/utils/cn";
import type { DashboardWidgetId } from "@/types/domain";

const WIDGET_TONES: Record<DashboardWidgetId, string> = {
  today_progress: "bg-inverse-accent-soft text-inverse-accent",
  today_tasks: "bg-accent-soft text-accent-soft-text",
  upcoming: "bg-info-soft text-info",
  projects_overview:
    "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
  habit_summary: "bg-success-soft text-success",
  quick_actions: "bg-warning-soft text-warning",
};

export function WidgetActionLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group/link inline-flex items-center gap-1.5 rounded-full px-1 py-0.5 text-xs font-bold text-accent transition-colors hover:text-accent-hover"
    >
      <span>{children}</span>
      <DirectionalIcon
        icon={ArrowRight}
        className="h-3.5 w-3.5 transition-transform duration-200 ltr:group-hover/link:translate-x-0.5 rtl:group-hover/link:-translate-x-0.5"
      />
    </Link>
  );
}

export interface DashboardWidgetCardProps {
  id: DashboardWidgetId;
  action?: ReactNode;
  children: ReactNode;
}

export function DashboardWidgetCard({
  id,
  action,
  children,
}: DashboardWidgetCardProps) {
  const t = useTranslation();
  const label = t.pages.overview.widgetLabels[id];

  return (
    <Card
      aria-labelledby={`widget-${id}-title`}
      className="flex min-w-0 flex-col rounded-2xl transition-[box-shadow,border-color] duration-300 hover:border-border-strong/80 hover:shadow-lift"
    >
      <div className="flex flex-row items-start justify-between gap-3 p-5 pb-4 sm:px-6 sm:pt-6">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
              WIDGET_TONES[id]
            )}
          >
            <DashboardWidgetIcon id={id} className="h-[17px] w-[17px]" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <CardTitle
              id={`widget-${id}-title`}
              className="text-[16px] font-semibold leading-tight tracking-[-0.02em]"
            >
              {label.title}
            </CardTitle>
            <CardDescription className="text-xs leading-snug">
              {label.description}
            </CardDescription>
          </div>
        </div>
        {action ? <div className="shrink-0 pt-0.5">{action}</div> : null}
      </div>
      <CardContent className="flex-1 p-5 pt-0 sm:px-6 sm:pb-6">
        {children}
      </CardContent>
    </Card>
  );
}
