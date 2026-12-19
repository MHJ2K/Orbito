"use client";

import {
  Calendar,
  Copy,
  Edit3,
  ListChecks,
  MoreHorizontal,
  Repeat,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { PriorityBadge } from "@/components/tasks/priority-badge";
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
import {
  getSubtaskCompletionStats,
  isTaskOverdue,
} from "@/features/tasks/task-logic";
import {
  getScopeStatuses,
  getStatusDisplayName,
  getTaskStatus,
  type TaskStatusMap,
} from "@/features/tasks/task-status-logic";
import { formatLocalizedDate, formatLocalizedTime } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatNumber } from "@/lib/i18n/formatters";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import type { Project, Task, TaskStatus } from "@/types/domain";

export interface TaskRowProps {
  task: Task;
  project?: Project;
  statuses: readonly TaskStatus[];
  statusMap: TaskStatusMap;
  onToggleComplete: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDuplicate: (task: Task) => void;
  onDelete: (task: Task) => void;
  onStatusChange: (task: Task, statusId: string) => void;
}

export function TaskRow({
  task,
  project,
  statuses,
  statusMap,
  onToggleComplete,
  onEdit,
  onDuplicate,
  onDelete,
  onStatusChange,
}: TaskRowProps) {
  const { locale, dictionary: t } = useLocale();
  const status = getTaskStatus(task, statusMap);
  const isDone = status.kind === "done";
  const isInProgress = status.kind === "in_progress";
  const statusLabel = getStatusDisplayName(status, t.taskStatus);
  const overdue = isTaskOverdue(task, undefined, statusMap);
  const subtaskStats = getSubtaskCompletionStats(task);
  const projectPalette = project ? ACCENT_COLOR_STYLES[project.color] : null;
  const moveTargets = getScopeStatuses(statuses, task.projectId).filter(
    (option) => option.id !== task.status
  );
  const showStatusBadge =
    !isDone && (isInProgress || status.preset !== "todo");

  return (
    <div
      className={cn(
        "group relative flex items-start gap-3 px-4 py-3.5 transition-colors duration-200 hover:bg-surface-subtle/45 sm:px-5",
        isDone && "bg-surface-subtle/20"
      )}
    >
      {!isDone && overdue ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-3.5 start-0 w-[3px] rounded-e-full bg-danger"
        />
      ) : null}
      {!isDone && isInProgress ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-3.5 start-0 w-[3px] rounded-e-full bg-accent"
        />
      ) : null}

      <Checkbox
        checked={isDone}
        onCheckedChange={() => onToggleComplete(task)}
        aria-label={
          isDone ? t.pages.tasks.reopenTask : t.pages.tasks.markComplete
        }
        className="mt-0.5"
      />

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          <button
            type="button"
            onClick={() => onEdit(task)}
            className={cn(
              "min-w-0 text-start text-[14px] font-semibold leading-snug text-ink transition-colors hover:text-accent",
              isDone && "text-ink-muted line-through decoration-ink-muted/50"
            )}
          >
            <span dir="auto" className="break-words">
              {task.title}
            </span>
          </button>

          {showStatusBadge ? (
            <Badge variant={isInProgress ? "accent" : "neutral"} dir="auto">
              {statusLabel}
            </Badge>
          ) : null}

          {task.recurrence ? (
            <span
              title={t.pages.tasks.recurrenceLabel}
              className="inline-flex items-center text-ink-muted"
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          ) : null}
        </div>

        {task.description ? (
          <p
            className="mt-1 line-clamp-1 text-xs leading-relaxed text-ink-secondary"
            dir="auto"
          >
            {task.description}
          </p>
        ) : null}

        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11.5px] text-ink-muted">
          {task.dueDate ? (
            <span
              className={cn(
                "inline-flex items-center gap-1",
                overdue &&
                  !isDone &&
                  "rounded-md bg-danger-soft px-1.5 py-0.5 font-semibold text-danger"
              )}
            >
              <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{formatLocalizedDate(task.dueDate, locale, "medium")}</span>
              {task.scheduledTime ? (
                <span>
                  · {formatLocalizedTime(task.scheduledTime, locale)}
                </span>
              ) : null}
              {overdue && !isDone ? (
                <span>({t.pages.tasks.overdueLabel})</span>
              ) : null}
            </span>
          ) : null}

          {project && projectPalette ? (
            <Link
              href={`/projects/${project.id}`}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-medium transition-opacity hover:opacity-80",
                projectPalette.softBg,
                projectPalette.text
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  projectPalette.dot
                )}
              />
              <span className="max-w-36 truncate" dir="auto">
                {project.name}
              </span>
            </Link>
          ) : null}

          {subtaskStats.total > 0 ? (
            <span className="inline-flex items-center gap-1">
              <ListChecks className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {formatNumber(subtaskStats.completed, locale)}/
                {formatNumber(subtaskStats.total, locale)}{" "}
                {t.pages.tasks.subtasksCount}
              </span>
            </span>
          ) : null}

          <PriorityBadge priority={task.priority} />

          {task.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md px-1.5 py-0.5 text-[11px] text-ink-muted ring-1 ring-inset ring-border/80"
            >
              <span dir="auto">#{tag}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="flex shrink-0 items-center">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`${t.common.actions}: ${task.title}`}
              className="h-8 w-8 rounded-lg text-ink-muted opacity-80 hover:opacity-100 group-hover:bg-surface group-hover:opacity-100"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => onEdit(task)}>
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.common.edit}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onDuplicate(task)}>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.common.duplicate}</span>
            </DropdownMenuItem>
            {moveTargets.length > 0 ? (
              <>
                <DropdownMenuSeparator />
                {moveTargets.map((option) => (
                  <DropdownMenuItem
                    key={option.id}
                    onSelect={() => onStatusChange(task, option.id)}
                  >
                    <span>
                      {t.pages.tasks.moveToStatus}:{" "}
                      {getStatusDisplayName(option, t.taskStatus)}
                    </span>
                  </DropdownMenuItem>
                ))}
              </>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => onDelete(task)}
              className="text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.common.delete}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
