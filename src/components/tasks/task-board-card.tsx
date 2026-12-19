"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Calendar,
  Copy,
  Edit3,
  ListChecks,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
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
  getStatusDisplayName,
  getTaskStatus,
  type TaskStatusMap,
} from "@/features/tasks/task-status-logic";
import { formatLocalizedDate } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import type { Project, Task, TaskStatus } from "@/types/domain";

export interface BoardCardActions {
  onToggleComplete?: (task: Task) => void;
  onEdit?: (task: Task) => void;
  onDuplicate?: (task: Task) => void;
  onDelete?: (task: Task) => void;
  onMoveToStatus?: (task: Task, statusId: string) => void;
}

export interface BoardCardContentProps extends BoardCardActions {
  task: Task;
  project?: Project;
  statusMap: TaskStatusMap;
  /** Column status used for visual completion while a move is persisting. */
  displayStatus?: TaskStatus;
  /** Column status ids offered in the "Move to" menu. */
  moveOptions?: readonly TaskStatus[];
  /** The board column currently rendering this card. */
  columnStatusId?: string;
  hideProjectChip?: boolean;
  isOverlay?: boolean;
}

export function BoardCardContent({
  task,
  project,
  statusMap,
  displayStatus,
  moveOptions = [],
  columnStatusId,
  hideProjectChip = false,
  isOverlay = false,
  onToggleComplete,
  onEdit,
  onDuplicate,
  onDelete,
  onMoveToStatus,
}: BoardCardContentProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.tasks;

  const status = displayStatus ?? getTaskStatus(task, statusMap);
  const isDone = status.kind === "done";
  const overdue = isTaskOverdue(task, undefined, statusMap);
  const subtaskStats = getSubtaskCompletionStats(task);
  const moveTargets = moveOptions.filter(
    (option) => option.id !== task.status && option.id !== columnStatusId
  );

  return (
    <div
      className={cn(
        "rounded-xl border border-border/80 bg-surface p-3.5 text-start shadow-[0_1px_2px_rgba(35,29,22,0.04)] transition-[box-shadow,border-color,transform] duration-200 hover:border-border-strong hover:shadow-card",
        isDone && "bg-surface-subtle/35",
        isOverlay && "scale-[1.03] shadow-lift ring-2 ring-accent"
      )}
    >
      <div className="flex items-start gap-2">
        {!isOverlay && onToggleComplete ? (
          <Checkbox
            checked={isDone}
            onCheckedChange={() => onToggleComplete(task)}
            aria-label={isDone ? copy.reopenTask : copy.markComplete}
            className="mt-0.5 cursor-pointer"
          />
        ) : null}

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onEdit?.(task)}
            className={cn(
              "cursor-pointer break-words text-start text-sm font-semibold leading-snug text-ink transition-colors hover:text-accent",
              isDone && "text-ink-muted line-through decoration-ink-muted/50"
            )}
          >
            <span dir="auto">{task.title}</span>
          </button>
        </div>

        {!isOverlay ? (
          <div className="-me-1 -mt-1 flex shrink-0 items-center">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${t.common.actions}: ${task.title}`}
                  className="h-7 w-7 cursor-pointer rounded-lg text-ink-muted"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => onEdit?.(task)}>
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.common.edit}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onDuplicate?.(task)}>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.common.duplicate}</span>
                </DropdownMenuItem>
                {moveTargets.length > 0 && onMoveToStatus ? (
                  <>
                    <DropdownMenuSeparator />
                    {moveTargets.map((option) => (
                      <DropdownMenuItem
                        key={option.id}
                        onSelect={() => onMoveToStatus(task, option.id)}
                      >
                        <span>
                          {copy.moveToStatus}:{" "}
                          {getStatusDisplayName(option, t.taskStatus)}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => onDelete?.(task)}
                  className="text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.common.delete}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : null}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <PriorityBadge priority={task.priority} />

        {task.dueDate ? (
          <Badge
            variant={overdue && !isDone ? "danger" : "neutral"}
            className="gap-1"
          >
            <Calendar className="h-3 w-3" aria-hidden="true" />
            <span>{formatLocalizedDate(task.dueDate, locale, "short")}</span>
          </Badge>
        ) : null}

        {subtaskStats.total > 0 ? (
          <Badge variant="neutral" className="gap-1">
            <ListChecks className="h-3 w-3" aria-hidden="true" />
            <span>
              {formatNumber(subtaskStats.completed, locale)}/
              {formatNumber(subtaskStats.total, locale)}
            </span>
          </Badge>
        ) : null}

        {project && !hideProjectChip ? (
          <Badge variant="neutral" className="gap-1.5">
            <span
              aria-hidden="true"
              className={cn(
                "h-2 w-2 rounded-full",
                ACCENT_COLOR_STYLES[project.color].dot
              )}
            />
            <span className="max-w-24 truncate" dir="auto">
              {project.name}
            </span>
          </Badge>
        ) : null}
      </div>
    </div>
  );
}

export interface SortableBoardCardProps {
  task: Task;
  status: TaskStatus;
  project?: Project;
  statusMap: TaskStatusMap;
  moveOptions: readonly TaskStatus[];
  hideProjectChip?: boolean;
  actions: BoardCardActions;
}

export function SortableBoardCard({
  task,
  status,
  project,
  statusMap,
  moveOptions,
  hideProjectChip,
  actions,
}: SortableBoardCardProps) {
  const { dictionary: t } = useLocale();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: { type: "task", statusId: status.id },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      role="group"
      aria-label={formatMessage(t.pages.tasks.board.dragCardAria, {
        title: task.title,
      })}
      className={cn(
        "group/card relative cursor-grab touch-manipulation select-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:cursor-grabbing",
        isDragging && "z-10 opacity-40"
      )}
    >
      <BoardCardContent
        task={task}
        project={project}
        statusMap={statusMap}
        displayStatus={status}
        moveOptions={moveOptions}
        columnStatusId={status.id}
        hideProjectChip={hideProjectChip}
        {...actions}
      />
    </div>
  );
}
