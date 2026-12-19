"use client";

import { useMemo } from "react";
import { TaskRow } from "@/components/tasks/task-row";
import { Badge } from "@/components/ui/badge";
import { type TaskStatusMap } from "@/features/tasks/task-status-logic";
import { groupTasksForSchedule } from "@/features/tasks/task-logic";
import { formatLocalizedDate, getTodayISODate } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatNumber } from "@/lib/i18n/formatters";
import type { Project, Task, TaskStatus } from "@/types/domain";

export interface TaskScheduleViewProps {
  tasks: Task[];
  projectMap: Map<string, Project>;
  statuses: readonly TaskStatus[];
  statusMap: TaskStatusMap;
  onToggleComplete: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDuplicate: (task: Task) => void;
  onDelete: (task: Task) => void;
  onStatusChange: (task: Task, statusId: string) => void;
}

export function TaskScheduleView({
  tasks,
  projectMap,
  statuses,
  statusMap,
  onToggleComplete,
  onEdit,
  onDuplicate,
  onDelete,
  onStatusChange,
}: TaskScheduleViewProps) {
  const { locale, dictionary: t } = useLocale();
  const grouped = useMemo(
    () => groupTasksForSchedule(tasks, getTodayISODate(), statusMap),
    [tasks, statusMap]
  );

  const sections: Array<{
    key: string;
    title: string;
    tone?: "danger" | "accent" | "neutral";
    items: Task[];
  }> = [
    ...(grouped.overdue.length > 0
      ? [
          {
            key: "overdue",
            title: t.pages.tasks.dueOverdue,
            tone: "danger" as const,
            items: grouped.overdue,
          },
        ]
      : []),
    ...(grouped.today.length > 0
      ? [
          {
            key: "today",
            title: t.pages.tasks.dueToday,
            tone: "accent" as const,
            items: grouped.today,
          },
        ]
      : []),
    ...grouped.upcoming.map((bucket) => ({
      key: `date-${bucket.date}`,
      title: formatLocalizedDate(bucket.date, locale, "full"),
      tone: "neutral" as const,
      items: bucket.tasks,
    })),
    ...(grouped.unscheduled.length > 0
      ? [
          {
            key: "unscheduled",
            title: t.pages.tasks.dueUnscheduled,
            tone: "neutral" as const,
            items: grouped.unscheduled,
          },
        ]
      : []),
    ...(grouped.completed.length > 0
      ? [
          {
            key: "completed",
            title: t.taskStatus.done,
            tone: "neutral" as const,
            items: grouped.completed,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      {sections.map((section) => (
        <section key={section.key} className="space-y-2">
          <div className="flex items-center gap-2 px-1.5">
            <h2 className="eyebrow text-ink">{section.title}</h2>
            <Badge variant={section.tone ?? "neutral"}>
              {formatNumber(section.items.length, locale)}
            </Badge>
          </div>
          <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
            {section.items.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                project={
                  task.projectId ? projectMap.get(task.projectId) : undefined
                }
                statuses={statuses}
                statusMap={statusMap}
                onToggleComplete={onToggleComplete}
                onEdit={onEdit}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
                onStatusChange={onStatusChange}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
