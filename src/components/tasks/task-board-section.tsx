"use client";

import { ArrowRight, Inbox } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { ProjectIconView } from "@/components/projects/project-icon-view";
import { DirectionalIcon } from "@/components/shared/directional-icon";
import {
  TaskBoardView,
  type TaskBoardColumnModel,
} from "@/components/tasks/task-board-view";
import type { BoardCardActions } from "@/components/tasks/task-board-card";
import { useTaskStatusManager } from "@/components/tasks/use-task-status-manager";
import { Badge } from "@/components/ui/badge";
import {
  getScopeStatuses,
  type TaskStatusMap,
} from "@/features/tasks/task-status-logic";
import { useLocale } from "@/lib/i18n/context";
import { formatNumber } from "@/lib/i18n/formatters";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import type { Project, Task, TaskStatus } from "@/types/domain";

export interface TaskBoardSectionProps {
  /** Null renders the workspace defaults board for tasks without a project. */
  project: Project | null;
  showHeader?: boolean;
  compact?: boolean;
  tasks: Task[];
  /** Unfiltered workspace tasks used for accurate column deletion counts. */
  allTasks?: readonly Task[];
  statuses: readonly TaskStatus[];
  statusMap: TaskStatusMap;
  projectMap: Map<string, Project>;
  cardActions: BoardCardActions;
  onQuickAdd: (
    projectId: string | null,
    statusId: string,
    title: string
  ) => Promise<boolean>;
  onMoveTask: (
    task: Task,
    targetStatusId: string,
    targetIndex: number
  ) => Promise<boolean> | boolean;
  onReload: () => Promise<void>;
}

/**
 * One scope's Kanban board (a project's own columns, or the workspace
 * defaults for tasks without a project) with its own column management.
 */
export function TaskBoardSection({
  project,
  showHeader = false,
  compact = false,
  tasks,
  allTasks,
  statuses,
  statusMap,
  projectMap,
  cardActions,
  onQuickAdd,
  onMoveTask,
  onReload,
}: TaskBoardSectionProps) {
  const { locale, dictionary: t } = useLocale();
  const scopeProjectId = project?.id ?? null;

  const scopeStatuses = useMemo(
    () => getScopeStatuses(statuses, scopeProjectId),
    [scopeProjectId, statuses]
  );

  const columns = useMemo<TaskBoardColumnModel[]>(
    () =>
      scopeStatuses.map((status) => ({
        status,
        tasks: tasks.filter((task) => task.status === status.id),
      })),
    [scopeStatuses, tasks]
  );

  const statusManager = useTaskStatusManager({
    scopeProjectId,
    statuses,
    tasks: allTasks ?? tasks,
    reload: onReload,
  });

  const board = (
    <TaskBoardView
      columns={columns}
      statusMap={statusMap}
      projectMap={projectMap}
      hideProjectChip
      compact={compact}
      canManageStatuses
      onAddTask={(statusId, title) =>
        onQuickAdd(scopeProjectId, statusId, title)
      }
      onMoveTask={onMoveTask}
      cardActions={cardActions}
      onCreateStatus={statusManager.openCreateStatus}
      onEditStatus={statusManager.openEditStatus}
      onDeleteStatus={statusManager.openDeleteStatus}
      onMoveStatusOrder={statusManager.moveStatus}
    />
  );

  if (!showHeader) {
    return (
      <>
        {board}
        {statusManager.dialogs}
      </>
    );
  }

  const headingId = `tasks-board-${scopeProjectId ?? "unassigned"}`;
  const palette = project ? ACCENT_COLOR_STYLES[project.color] : null;
  const title = project
    ? project.name
    : t.pages.tasks.unassignedProject;

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
              project && palette
                ? `${palette.softBg} ${palette.text}`
                : "bg-surface-subtle text-ink-secondary"
            )}
          >
            {project ? (
              <ProjectIconView iconKey={project.icon} className="h-4 w-4" />
            ) : (
              <Inbox className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <h2
            id={headingId}
            className="truncate font-display text-base font-semibold tracking-tight text-ink"
            dir="auto"
          >
            {title}
          </h2>
          <Badge variant="neutral">{formatNumber(tasks.length, locale)}</Badge>
        </div>

        {project ? (
          <Link
            href={`/projects/${project.id}/board`}
            aria-label={`${t.pages.projects.openBoard}: ${project.name}`}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-accent"
          >
            <span>{t.pages.projects.openBoard}</span>
            <DirectionalIcon icon={ArrowRight} className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>

      {board}
      {statusManager.dialogs}
    </section>
  );
}
