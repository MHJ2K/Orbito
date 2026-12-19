"use client";

import { ArrowLeft, FolderKanban, Kanban, List, Plus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ProjectIconView } from "@/components/projects/project-icon-view";
import { ProjectWorkspaceNav } from "@/components/projects/project-workspace-nav";
import { DirectionalIcon } from "@/components/shared/directional-icon";
import {
  TaskBoardView,
  type TaskBoardColumnModel,
} from "@/components/tasks/task-board-view";
import {
  TaskFormDialog,
  type TaskFormValues,
} from "@/components/tasks/task-form-dialog";
import { TaskRow } from "@/components/tasks/task-row";
import { useTaskStatusManager } from "@/components/tasks/use-task-status-manager";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { ProgressBar } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { calculateProjectProgress } from "@/features/projects/project-logic";
import {
  buildStatusMap,
  getDoneStatusId,
  getReopenStatusId,
  getScopeStatuses,
  getStatusKind,
  isTaskDone,
} from "@/features/tasks/task-status-logic";
import {
  changeTaskStatus,
  moveTaskOnBoard,
} from "@/features/tasks/task-operations";
import { getTodayISODate } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatNumber, formatPercent } from "@/lib/i18n/formatters";
import { projectsRepository } from "@/lib/storage/repositories/projects";
import { taskStatusesRepository } from "@/lib/storage/repositories/task-statuses";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";
import type { Project, Task, TaskStatus } from "@/types/domain";

export function ProjectBoardShell({ projectId }: { projectId: string }) {
  const { locale, dictionary: t } = useLocale();
  const dataVersion = useUIStore((state) => state.dataVersion);
  const bumpDataVersion = useUIStore((state) => state.bumpDataVersion);
  const showToast = useToastStore((state) => state.showToast);

  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<Project | null>(null);
  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [statuses, setStatuses] = useState<TaskStatus[]>([]);
  const [tasksView, setTasksView] = useState<"board" | "list">("board");

  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deleteTaskTarget, setDeleteTaskTarget] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState(false);
  const [assignTaskId, setAssignTaskId] = useState<string>("");

  const loadData = useCallback(async () => {
    const [projectRes, projectsRes, tasksRes, statusesRes] = await Promise.all([
      projectsRepository.getById(projectId),
      projectsRepository.getAll(),
      tasksRepository.getAll(),
      taskStatusesRepository.getAll(),
    ]);
    setProject(projectRes.ok ? projectRes.data : null);
    setAllProjects(projectsRes.ok ? projectsRes.data : []);
    setAllTasks(tasksRes.ok ? tasksRes.data : []);
    setStatuses(statusesRes.ok ? statusesRes.data : []);
    setLoading(false);
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      projectsRepository.getById(projectId),
      projectsRepository.getAll(),
      tasksRepository.getAll(),
      taskStatusesRepository.getAll(),
    ])
      .then(([projectRes, projectsRes, tasksRes, statusesRes]) => {
        if (cancelled) return;
        setProject(projectRes.ok ? projectRes.data : null);
        setAllProjects(projectsRes.ok ? projectsRes.data : []);
        setAllTasks(tasksRes.ok ? tasksRes.data : []);
        setStatuses(statusesRes.ok ? statusesRes.data : []);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setProject(null);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, dataVersion]);

  const statusMap = useMemo(() => buildStatusMap(statuses), [statuses]);

  const projectTasks = useMemo(
    () => allTasks.filter((task) => task.projectId === projectId),
    [allTasks, projectId]
  );

  const unassignedTasks = useMemo(
    () => allTasks.filter((task) => task.projectId === null),
    [allTasks]
  );

  const projectStatuses = useMemo(
    () => getScopeStatuses(statuses, projectId),
    [projectId, statuses]
  );

  const boardColumns = useMemo<TaskBoardColumnModel[]>(
    () =>
      projectStatuses.map((status) => ({
        status,
        tasks: projectTasks.filter((task) => task.status === status.id),
      })),
    [projectStatuses, projectTasks]
  );

  const projectScopeMap = useMemo(() => {
    const map = new Map<string, Project>();
    if (project) map.set(project.id, project);
    return map;
  }, [project]);

  const progress = useMemo(
    () =>
      calculateProjectProgress(projectTasks, getTodayISODate(), statusMap),
    [projectTasks, statusMap]
  );

  const statusManager = useTaskStatusManager({
    scopeProjectId: projectId,
    statuses,
    tasks: projectTasks,
    reload: loadData,
  });

  const handleTaskSubmit = async (values: TaskFormValues) => {
    if (editingTask) {
      const res = await tasksRepository.update(editingTask.id, values);
      if (!res.ok) {
        showToast({ title: t.storage.errorGeneric, variant: "danger" });
        return;
      }
      showToast({ title: t.pages.tasks.updatedToast, variant: "success" });
    } else {
      const res = await tasksRepository.create({
        ...values,
        projectId,
      });
      if (!res.ok) {
        showToast({ title: t.storage.errorGeneric, variant: "danger" });
        return;
      }
      showToast({ title: t.pages.tasks.createdToast, variant: "success" });
    }
    setTaskFormOpen(false);
    setEditingTask(null);
    await loadData();
    bumpDataVersion();
  };

  const handleAssignExistingTask = async (taskId: string) => {
    setAssignTaskId("");
    const res = await tasksRepository.update(taskId, { projectId });
    if (!res.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }
    showToast({ title: t.pages.tasks.updatedToast, variant: "success" });
    await loadData();
    bumpDataVersion();
  };

  const handleTaskStatusUpdate = async (task: Task, nextStatusId: string) => {
    const wasDone = isTaskDone(task, statusMap);
    const result = await changeTaskStatus(task, nextStatusId, {
      statuses,
      statusMap,
    });
    if (!result.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }
    if (!wasDone && getStatusKind(nextStatusId, statusMap) === "done") {
      showToast({
        title: result.spawnedRecurring
          ? t.pages.tasks.recurringNextToast
          : t.pages.tasks.completedToast,
        variant: "success",
      });
    }
    await loadData();
    bumpDataVersion();
  };

  const handleToggleTask = (task: Task) => {
    const nextStatusId = isTaskDone(task, statusMap)
      ? getReopenStatusId(statuses, task.projectId)
      : getDoneStatusId(statuses, task.projectId);
    void handleTaskStatusUpdate(task, nextStatusId);
  };

  const handleBoardMove = async (
    task: Task,
    targetStatusId: string,
    targetIndex: number
  ): Promise<boolean> => {
    const wasDone = isTaskDone(task, statusMap);
    const targetDone = getStatusKind(targetStatusId, statusMap) === "done";
    const result = await moveTaskOnBoard({
      tasks: projectTasks,
      taskId: task.id,
      targetStatusId,
      targetIndex,
      statuses,
      statusMap,
    });
    if (!result.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return false;
    }
    if (!result.moved) return true;

    if (!wasDone && targetDone) {
      showToast({
        title: result.spawnedRecurring
          ? t.pages.tasks.recurringNextToast
          : t.pages.tasks.completedToast,
        variant: "success",
      });
    }
    await loadData();
    bumpDataVersion();
    return true;
  };

  const handleBoardQuickAdd = async (
    statusId: string,
    title: string
  ): Promise<boolean> => {
    const result = await tasksRepository.create({
      title,
      description: "",
      status: statusId,
      priority: "medium",
      dueDate: null,
      scheduledTime: null,
      projectId,
      tags: [],
      subtasks: [],
      recurrence: null,
    });
    if (!result.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return false;
    }
    await loadData();
    bumpDataVersion();
    return true;
  };

  const handleDuplicateTask = async (task: Task) => {
    const res = await tasksRepository.create({
      title: task.title,
      description: task.description,
      status: getReopenStatusId(statuses, task.projectId),
      priority: task.priority,
      dueDate: task.dueDate,
      scheduledTime: task.scheduledTime,
      projectId: task.projectId,
      tags: task.tags,
      subtasks: task.subtasks.map((subtask) => ({
        ...subtask,
        completed: false,
      })),
      recurrence: task.recurrence,
    });
    if (res.ok) {
      showToast({ title: t.pages.tasks.duplicatedToast, variant: "success" });
      await loadData();
      bumpDataVersion();
    }
  };

  const handleConfirmDeleteTask = async () => {
    if (!deleteTaskTarget) return;
    setDeletingTask(true);
    const res = await tasksRepository.delete(deleteTaskTarget.id);
    setDeletingTask(false);
    setDeleteTaskTarget(null);
    if (res.ok) {
      showToast({ title: t.pages.tasks.deletedToast });
      await loadData();
      bumpDataVersion();
    }
  };

  if (loading) {
    return <LoadingState label={t.common.loading} rows={3} />;
  }

  if (!project) {
    return (
      <EmptyState
        icon={FolderKanban}
        title={t.pages.projects.notFoundTitle}
        description={t.pages.projects.notFoundDescription}
        action={
          <Button asChild variant="outline">
            <Link href="/projects">
              <DirectionalIcon icon={ArrowLeft} className="h-4 w-4" />
              <span>{t.pages.projects.backToProjects}</span>
            </Link>
          </Button>
        }
      />
    );
  }

  const colorStyle = ACCENT_COLOR_STYLES[project.color];

  return (
    <div>
      <PageHeader
        title={project.name}
        description={project.description || undefined}
        breadcrumbs={[
          { label: t.nav.projects, href: "/projects" },
          { label: project.name, href: `/projects/${project.id}` },
          { label: t.pages.tasks.viewBoard },
        ]}
        leading={
          <span
            className={cn(
              "flex h-14 w-14 items-center justify-center rounded-2xl shadow-card",
              colorStyle.softBg,
              colorStyle.text
            )}
          >
            <ProjectIconView iconKey={project.icon} className="h-6 w-6" />
          </span>
        }
        actions={
          <Button
            onClick={() => {
              setEditingTask(null);
              setTaskFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.pages.projects.addTaskInProject}</span>
          </Button>
        }
      />

      <ProjectWorkspaceNav projectId={projectId} />

      <div className="mt-5 space-y-4">
        <div className="rounded-2xl border border-border/80 bg-surface p-3 shadow-card sm:p-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <Tabs
                value={tasksView}
                onValueChange={(value) =>
                  setTasksView(value as "board" | "list")
                }
              >
                <TabsList>
                  <TabsTrigger value="board">
                    <Kanban className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.pages.tasks.viewBoard}</span>
                  </TabsTrigger>
                  <TabsTrigger value="list">
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.pages.tasks.viewList}</span>
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="flex min-w-0 items-center gap-2.5">
                <ProgressBar
                  value={progress.percentage}
                  label={`${t.pages.projects.progressLabel}: ${formatPercent(progress.percentage, locale)}`}
                  className="h-1.5 w-24 sm:w-32"
                  indicatorClassName={colorStyle.bar}
                />
                <span className="whitespace-nowrap text-xs font-medium text-ink-secondary">
                  {formatNumber(progress.completed, locale)}/
                  {formatNumber(progress.total, locale)}{" "}
                  {t.pages.projects.completedTasksLabel}
                </span>
                <span className="font-display text-sm font-semibold tracking-tight text-ink">
                  {formatPercent(progress.percentage, locale)}
                </span>
              </div>
            </div>

            {unassignedTasks.length > 0 ? (
              <Select
                value={assignTaskId}
                onValueChange={(value) => {
                  if (value) void handleAssignExistingTask(value);
                }}
              >
                <SelectTrigger
                  aria-label={t.pages.projects.assignExistingTask}
                  className="h-9 w-full rounded-xl border-border/70 bg-surface text-xs font-medium xl:w-64"
                >
                  <SelectValue
                    placeholder={t.pages.projects.assignTaskPlaceholder}
                  />
                </SelectTrigger>
                <SelectContent>
                  {unassignedTasks.map((task) => (
                    <SelectItem key={task.id} value={task.id}>
                      {task.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
          </div>
        </div>

        {tasksView === "board" ? (
          <TaskBoardView
            columns={boardColumns}
            statusMap={statusMap}
            projectMap={projectScopeMap}
            hideProjectChip
            canManageStatuses
            onAddTask={handleBoardQuickAdd}
            onMoveTask={handleBoardMove}
            cardActions={{
              onToggleComplete: handleToggleTask,
              onEdit: (item) => {
                setEditingTask(item);
                setTaskFormOpen(true);
              },
              onDuplicate: (item) => void handleDuplicateTask(item),
              onDelete: (item) => setDeleteTaskTarget(item),
              onMoveToStatus: (item, nextStatusId) =>
                void handleTaskStatusUpdate(item, nextStatusId),
            }}
            onCreateStatus={statusManager.openCreateStatus}
            onEditStatus={statusManager.openEditStatus}
            onDeleteStatus={statusManager.openDeleteStatus}
            onMoveStatusOrder={statusManager.moveStatus}
          />
        ) : projectTasks.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title={t.pages.projects.noTasksInProject}
            description={t.pages.tasks.emptyDescription}
            action={
              <Button
                onClick={() => {
                  setEditingTask(null);
                  setTaskFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{t.pages.projects.addTaskInProject}</span>
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
            {projectTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                statuses={statuses}
                statusMap={statusMap}
                onToggleComplete={handleToggleTask}
                onEdit={(item) => {
                  setEditingTask(item);
                  setTaskFormOpen(true);
                }}
                onDuplicate={(item) => void handleDuplicateTask(item)}
                onDelete={(item) => setDeleteTaskTarget(item)}
                onStatusChange={(item, nextStatusId) =>
                  void handleTaskStatusUpdate(item, nextStatusId)
                }
              />
            ))}
          </div>
        )}
      </div>

      <TaskFormDialog
        open={taskFormOpen}
        onOpenChange={setTaskFormOpen}
        task={editingTask}
        defaultProjectId={projectId}
        defaultStatusId={getReopenStatusId(statuses, projectId)}
        projects={allProjects}
        statuses={statuses}
        onSubmit={handleTaskSubmit}
      />

      <ConfirmDialog
        open={Boolean(deleteTaskTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTaskTarget(null);
        }}
        title={t.pages.tasks.deleteConfirmTitle}
        description={t.pages.tasks.deleteConfirmDescription}
        confirmLabel={t.common.delete}
        variant="danger"
        busy={deletingTask}
        onConfirm={handleConfirmDeleteTask}
      />

      {statusManager.dialogs}
    </div>
  );
}
