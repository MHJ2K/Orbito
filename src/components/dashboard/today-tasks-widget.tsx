"use client";

import { Calendar, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import {
  DashboardWidgetCard,
  WidgetActionLink,
} from "@/components/dashboard/dashboard-widget-card";
import { PriorityBadge } from "@/components/tasks/priority-badge";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import {
  isTaskDone,
  type TaskStatusMap,
} from "@/features/tasks/task-status-logic";
import { isTaskOverdue } from "@/features/tasks/task-logic";
import { formatLocalizedDate, formatLocalizedTime } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatNumber } from "@/lib/i18n/formatters";
import { cn } from "@/lib/utils/cn";
import type { Task } from "@/types/domain";

export interface TodayTasksWidgetProps {
  overdue: Task[];
  dueToday: Task[];
  statusMap: TaskStatusMap;
  onToggleTask: (task: Task) => void;
}

export function TodayTasksWidget({
  overdue,
  dueToday,
  statusMap,
  onToggleTask,
}: TodayTasksWidgetProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.overview.todayTasks;

  return (
    <DashboardWidgetCard
      id="today_tasks"
      action={<WidgetActionLink href="/tasks">{t.common.viewAll}</WidgetActionLink>}
    >
      {overdue.length === 0 && dueToday.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={copy.emptyTitle}
          description={copy.emptyDescription}
          className="border-0 bg-transparent px-2 py-8"
        />
      ) : (
        <div className="space-y-5">
          {overdue.length > 0 ? (
            <section aria-labelledby="dashboard-overdue-heading">
              <div className="mb-2 flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-danger"
                />
                <h3
                  id="dashboard-overdue-heading"
                  className="eyebrow text-[10.5px] text-danger"
                >
                  {copy.overdueHeading}
                </h3>
                <Badge variant="danger">
                  {formatNumber(overdue.length, locale)}
                </Badge>
              </div>
              <TaskCompactList
                tasks={overdue}
                statusMap={statusMap}
                onToggleTask={onToggleTask}
                tone="danger"
              />
            </section>
          ) : null}

          {dueToday.length > 0 ? (
            <section aria-labelledby="dashboard-due-today-heading">
              <div className="mb-2 flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-accent"
                />
                <h3
                  id="dashboard-due-today-heading"
                  className="eyebrow text-[10.5px]"
                >
                  {copy.dueTodayHeading}
                </h3>
                <Badge variant="neutral">
                  {formatNumber(dueToday.length, locale)}
                </Badge>
              </div>
              <TaskCompactList
                tasks={dueToday}
                statusMap={statusMap}
                onToggleTask={onToggleTask}
                tone="accent"
              />
            </section>
          ) : null}
        </div>
      )}
    </DashboardWidgetCard>
  );
}

function TaskCompactList({
  tasks,
  statusMap,
  onToggleTask,
  tone,
}: {
  tasks: Task[];
  statusMap: TaskStatusMap;
  onToggleTask: (task: Task) => void;
  tone: "danger" | "accent";
}) {
  const { locale, dictionary: t } = useLocale();

  return (
    <ul className="-mx-2 space-y-0.5">
      {tasks.map((task) => {
        const isDone = isTaskDone(task, statusMap);
        const overdue = isTaskOverdue(task, undefined, statusMap);
        return (
          <li
            key={task.id}
            className={cn(
              "group flex items-start gap-3 rounded-xl px-2.5 py-2.5 transition-colors duration-200 hover:bg-surface-subtle/70",
              tone === "danger" && "bg-danger-soft/35 hover:bg-danger-soft/55",
              isDone && "opacity-70"
            )}
          >
            <Checkbox
              checked={isDone}
              onCheckedChange={() => onToggleTask(task)}
              aria-label={`${isDone ? t.pages.tasks.reopenTask : t.pages.tasks.markComplete}: ${task.title}`}
              className="mt-0.5"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Link
                  href="/tasks"
                  className={cn(
                    "min-w-0 truncate text-[13.5px] font-semibold text-ink transition-colors hover:text-accent",
                    isDone && "text-ink-muted line-through"
                  )}
                >
                  <span dir="auto">{task.title}</span>
                </Link>
                <PriorityBadge priority={task.priority} />
              </div>
              {task.dueDate ? (
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-muted">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1",
                      overdue && "font-semibold text-danger"
                    )}
                  >
                    <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>
                      {formatLocalizedDate(task.dueDate, locale, "medium")}
                    </span>
                    {overdue ? (
                      <span>({t.pages.tasks.overdueLabel})</span>
                    ) : null}
                  </span>
                  {task.scheduledTime ? (
                    <span className="font-medium text-ink-secondary">
                      {formatLocalizedTime(task.scheduledTime, locale)}
                    </span>
                  ) : null}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
