"use client";

import {
  ArrowDownUp,
  Calendar,
  CheckSquare,
  Kanban,
  List,
  Plus,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { TaskBoardSection } from "@/components/tasks/task-board-section";
import {
  TaskFormDialog,
  type TaskFormValues,
} from "@/components/tasks/task-form-dialog";
import { TaskRow } from "@/components/tasks/task-row";
import { TaskScheduleView } from "@/components/tasks/task-schedule-view";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { SearchInput } from "@/components/ui/search-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { sortProjectBoards } from "@/features/projects/project-logic";
import {
  DEFAULT_TASK_FILTERS,
  filterTasks,
  sortTasks,
  type SortDirection,
  type TaskDueFilter,
  type TaskFilterState,
  type TaskSortBy,
  type TaskViewMode,
} from "@/features/tasks/task-logic";
import {
  buildStatusMap,
  createDefaultStatuses,
  getDoneStatusId,
  getReopenStatusId,
  getScopeStatuses,
  getStatusDisplayName,
  getStatusKind,
  isLegacyTaskStatus,
  isTaskDone,
} from "@/features/tasks/task-status-logic";
import {
  changeTaskStatus,
  moveTaskOnBoard,
} from "@/features/tasks/task-operations";
import { getTodayISODate } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { projectsRepository } from "@/lib/storage/repositories/projects";
import { taskStatusesRepository } from "@/lib/storage/repositories/task-statuses";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";
import type { Project, Task, TaskPriority, TaskStatus } from "@/types/domain";

const FILTER_TRIGGER_CLASS =
  "h-8 w-auto min-w-[7.75rem] shrink-0 rounded-full border-border/70 bg-surface-subtle/45 px-3 text-xs font-semibold";

const UNASSIGNED_SCOPE = "unassigned";

export function TasksShell() {
  const { locale, dictionary: t } = useLocale();
  const dataVersion = useUIStore((state) => state.dataVersion);
  const bumpDataVersion = useUIStore((state) => state.bumpDataVersion);
  const showToast = useToastStore((state) => state.showToast);

  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [statuses, setStatuses] = useState<TaskStatus[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<TaskViewMode>("list");
  const [filters, setFilters] = useState<TaskFilterState>(DEFAULT_TASK_FILTERS);
  const [sortBy, setSortBy] = useState<TaskSortBy>("dueDate");
  const [sortDir, setSortDir] = useState<SortDirection>("asc");

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultStatusId, setDefaultStatusId] = useState<string>("todo");
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadWorkspaceData = useCallback(async () => {
    const [tasksRes, projectsRes, statusesRes] = await Promise.all([
      tasksRepository.getAll(),
      projectsRepository.getAll(),
      taskStatusesRepository.getAll(),
    ]);

    if (!tasksRes.ok) {
      setErrorMsg(t.storage.errorGeneric);
      setLoading(false);
      return;
    }

    setTasks(tasksRes.data);
    setProjects(projectsRes.ok ? projectsRes.data : []);
    setStatuses(statusesRes.ok ? statusesRes.data : []);
    setErrorMsg(null);
    setLoading(false);
  }, [t.storage.errorGeneric]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      tasksRepository.getAll(),
      projectsRepository.getAll(),
      taskStatusesRepository.getAll(),
    ])
      .then(([tasksRes, projectsRes, statusesRes]) => {
        if (cancelled) return;
        if (!tasksRes.ok) {
          setErrorMsg(t.storage.errorGeneric);
        } else {
          setTasks(tasksRes.data);
          setProjects(projectsRes.ok ? projectsRes.data : []);
          setStatuses(statusesRes.ok ? statusesRes.data : []);
          setErrorMsg(null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setErrorMsg(t.storage.errorUnavailable);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dataVersion, t.storage.errorGeneric, t.storage.errorUnavailable]);

  const statusMap = useMemo(() => buildStatusMap(statuses), [statuses]);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const project of projects) {
      map.set(project.id, project);
    }
    return map;
  }, [projects]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const task of tasks) {
      for (const tag of task.tags) {
        set.add(tag);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tasks]);

  const aggregateStatuses = useMemo(() => createDefaultStatuses(null), []);

  const visibleTasks = useMemo(() => {
    const filtered = filterTasks(tasks, filters, getTodayISODate(), statusMap);
    return sortTasks(filtered, sortBy, sortDir);
  }, [tasks, filters, sortBy, sortDir, statusMap]);

  const filterStatusOptions = useMemo(() => {
    if (filters.projectId === "all") return aggregateStatuses;
    if (filters.projectId === UNASSIGNED_SCOPE) {
      return getScopeStatuses(statuses, null);
    }
    return getScopeStatuses(statuses, filters.projectId);
  }, [aggregateStatuses, filters.projectId, statuses]);

  const handleViewModeChange = (value: string) => {
    const nextMode = value as TaskViewMode;
    setViewMode(nextMode);
    if (nextMode === "board") {
      // The status filter is stage-based across projects; each project board
      // already shows its own columns, so clear it when browsing all projects.
      setFilters((prev) =>
        prev.projectId === "all" && prev.status !== "all"
          ? { ...prev, status: "all" }
          : prev
      );
    }
  };

  const handleProjectFilterChange = (nextProjectId: string) => {
    setFilters((prev) => {
      let nextStatus = prev.status;
      if (nextProjectId === "all") {
        if (viewMode === "board" || !isLegacyTaskStatus(nextStatus)) {
          nextStatus = "all";
        }
      } else {
        const nextScope =
          nextProjectId === UNASSIGNED_SCOPE ? null : nextProjectId;
        const valid = getScopeStatuses(statuses, nextScope).some(
          (status) => status.id === nextStatus
        );
        if (!valid) nextStatus = "all";
      }
      return { ...prev, projectId: nextProjectId, status: nextStatus };
    });
  };

  const isAllProjectsBoard =
    viewMode === "board" && filters.projectId === "all";
  const showStatusFilter = !isAllProjectsBoard;

  const boardSections = useMemo<
    Array<{ key: string; project: Project | null; tasks: Task[] }>
  >(() => {
    if (filters.projectId === UNASSIGNED_SCOPE) {
      return [
        {
          key: UNASSIGNED_SCOPE,
          project: null,
          tasks: visibleTasks.filter((task) => task.projectId === null),
        },
      ];
    }

    if (filters.projectId !== "all") {
      const project = projectMap.get(filters.projectId) ?? null;
      return [
        {
          key: filters.projectId,
          project,
          tasks: visibleTasks.filter(
            (task) => task.projectId === filters.projectId
          ),
        },
      ];
    }

    const sections: Array<{
      key: string;
      project: Project | null;
      tasks: Task[];
    }> = [];
    for (const project of projects) {
      const scoped = visibleTasks.filter(
        (task) => task.projectId === project.id
      );
      if (scoped.length > 0) {
        sections.push({ key: project.id, project, tasks: scoped });
      }
    }
    const unassigned = visibleTasks.filter((task) => task.projectId === null);
    if (unassigned.length > 0) {
      sections.push({
        key: UNASSIGNED_SCOPE,
        project: null,
        tasks: unassigned,
      });
    }
    return sections;
  }, [filters.projectId, projectMap, projects, visibleTasks]);

  const orderedBoardSections = useMemo(() => {
    if (filters.projectId !== "all") return boardSections;

    const projectEntries = boardSections.flatMap((section) =>
      section.project
        ? [{ project: section.project, tasks: section.tasks }]
        : []
    );
    const sortedProjects = sortProjectBoards(
      projectEntries,
      sortBy,
      sortDir,
      locale,
      statusMap
    );
    const sortedSections = sortedProjects.map((entry) => ({
      key: entry.project.id,
      project: entry.project,
      tasks: entry.tasks,
    }));
    const workspaceSections = boardSections.filter(
      (section) => section.project === null
    );
    // The No project workspace board always stays at the bottom.
    return [...sortedSections, ...workspaceSections];
  }, [
    boardSections,
    filters.projectId,
    locale,
    sortBy,
    sortDir,
    statusMap,
  ]);

  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.status !== "all" ||
    filters.priority !== "all" ||
    filters.projectId !== "all" ||
    filters.due !== "all" ||
    filters.tag !== "all";

  const handleOpenNewTask = (statusId?: string) => {
    setEditingTask(null);
    setDefaultStatusId(statusId ?? getReopenStatusId(statuses, null));
    setFormOpen(true);
  };

  const handleOpenEditTask = (task: Task) => {
    setEditingTask(task);
    setDefaultStatusId(task.status);
    setFormOpen(true);
  };

  const completeTaskWithRecurrence = async (
    task: Task,
    nextStatusId: string
  ) => {
    const result = await changeTaskStatus(task, nextStatusId, {
      statuses,
      statusMap,
    });
    if (!result.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }

    if (getStatusKind(nextStatusId, statusMap) === "done") {
      showToast({
        title: result.spawnedRecurring
          ? t.pages.tasks.recurringNextToast
          : t.pages.tasks.completedToast,
        variant: "success",
      });
    }

    await loadWorkspaceData();
    bumpDataVersion();
  };

  const handleToggleComplete = (task: Task) => {
    const nextStatusId = isTaskDone(task, statusMap)
      ? getReopenStatusId(statuses, task.projectId)
      : getDoneStatusId(statuses, task.projectId);
    void completeTaskWithRecurrence(task, nextStatusId);
  };

  const handleStatusChange = (task: Task, statusId: string) => {
    void completeTaskWithRecurrence(task, statusId);
  };

  const handleBoardMove = async (
    task: Task,
    targetStatusId: string,
    targetIndex: number
  ): Promise<boolean> => {
    const wasDone = isTaskDone(task, statusMap);
    const targetDone = getStatusKind(targetStatusId, statusMap) === "done";
    const result = await moveTaskOnBoard({
      tasks,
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

    await loadWorkspaceData();
    bumpDataVersion();
    return true;
  };

  const handleBoardQuickAdd = async (
    taskProjectId: string | null,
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
      projectId: taskProjectId,
      tags: [],
      subtasks: [],
      recurrence: null,
    });

    if (!result.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return false;
    }

    await loadWorkspaceData();
    bumpDataVersion();
    return true;
  };

  const handleFormSubmit = async (values: TaskFormValues) => {
    if (editingTask) {
      const res = await tasksRepository.update(editingTask.id, values);
      if (!res.ok) {
        showToast({ title: t.storage.errorGeneric, variant: "danger" });
        return;
      }
      showToast({ title: t.pages.tasks.updatedToast, variant: "success" });
    } else {
      const res = await tasksRepository.create(values);
      if (!res.ok) {
        showToast({ title: t.storage.errorGeneric, variant: "danger" });
        return;
      }
      showToast({ title: t.pages.tasks.createdToast, variant: "success" });
    }

    setFormOpen(false);
    setEditingTask(null);
    await loadWorkspaceData();
    bumpDataVersion();
  };

  const handleDuplicate = async (task: Task) => {
    const res = await tasksRepository.create({
      title: task.title,
      description: task.description,
      status: getReopenStatusId(statuses, task.projectId),
      priority: task.priority,
      dueDate: task.dueDate,
      scheduledTime: task.scheduledTime,
      projectId: task.projectId,
      tags: task.tags,
      subtasks: task.subtasks.map((s) => ({ ...s, completed: false })),
      recurrence: task.recurrence,
    });
    if (!res.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }
    showToast({ title: t.pages.tasks.duplicatedToast, variant: "success" });
    await loadWorkspaceData();
    bumpDataVersion();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const snapshot = deleteTarget;
    setDeleting(true);
    const res = await tasksRepository.delete(snapshot.id);
    setDeleting(false);
    setDeleteTarget(null);

    if (!res.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }

    showToast({
      title: t.pages.tasks.deletedToast,
      action: {
        label: t.common.undo,
        onClick: () => {
          void tasksRepository.restore(snapshot).then((restored) => {
            if (restored.ok) {
              showToast({
                title: t.pages.tasks.restoredToast,
                variant: "success",
              });
              bumpDataVersion();
            }
          });
        },
      },
    });
    await loadWorkspaceData();
    bumpDataVersion();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.pages.tasks.title}
        description={t.pages.tasks.subtitle}
        actions={
          <Button onClick={() => handleOpenNewTask()}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.pages.tasks.createAction}</span>
          </Button>
        }
      />

      <div className="rounded-2xl border border-border/80 bg-surface p-3 shadow-card sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <SearchInput
              value={filters.search}
              onChange={(value) =>
                setFilters((prev) => ({ ...prev, search: value }))
              }
              placeholder={t.pages.tasks.searchPlaceholder}
              aria-label={t.pages.tasks.searchPlaceholder}
              className="w-full sm:max-w-xs lg:max-w-sm"
            />

            <Tabs
              value={viewMode}
              onValueChange={handleViewModeChange}
              className="shrink-0"
            >
              <TabsList className="w-full sm:w-auto">
                <TabsTrigger value="list" className="flex-1 sm:flex-none">
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.pages.tasks.viewList}</span>
                </TabsTrigger>
                <TabsTrigger value="board" className="flex-1 sm:flex-none">
                  <Kanban className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.pages.tasks.viewBoard}</span>
                </TabsTrigger>
                <TabsTrigger value="calendar" className="flex-1 sm:flex-none">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.pages.tasks.viewCalendar}</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Select
              value={sortBy}
              onValueChange={(v) => setSortBy(v as TaskSortBy)}
            >
              <SelectTrigger
                aria-label={
                  isAllProjectsBoard
                    ? t.pages.tasks.sortProjectsLabel
                    : t.pages.tasks.sortLabel
                }
                className="h-9 w-36 rounded-xl border-border/70 bg-surface-subtle/50 text-xs font-semibold sm:w-40"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dueDate">
                  {t.pages.tasks.sortDueDate}
                </SelectItem>
                <SelectItem value="priority">
                  {t.pages.tasks.sortPriority}
                </SelectItem>
                <SelectItem value="createdAt">
                  {t.pages.tasks.sortCreatedAt}
                </SelectItem>
                <SelectItem value="title">
                  {t.pages.tasks.sortTitle}
                </SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="icon"
              onClick={() =>
                setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
              }
              aria-label={t.pages.tasks.sortDirectionToggle}
              className="h-9 w-9 rounded-xl border-border/70 bg-surface-subtle/50"
            >
              <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 overflow-x-auto border-t border-border/60 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {showStatusFilter ? (
            <Select
              value={filters.status}
              onValueChange={(v) =>
                setFilters((prev) => ({
                  ...prev,
                  status: v,
                }))
              }
            >
              <SelectTrigger
                aria-label={t.pages.tasks.filterStatus}
                className={FILTER_TRIGGER_CLASS}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {t.pages.tasks.filterStatus}: {t.common.all}
                </SelectItem>
                {filterStatusOptions.map((status) => (
                  <SelectItem key={status.id} value={status.id}>
                    {getStatusDisplayName(status, t.taskStatus)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          <Select
            value={filters.priority}
            onValueChange={(v) =>
              setFilters((prev) => ({
                ...prev,
                priority: v as TaskPriority | "all",
              }))
            }
          >
            <SelectTrigger
              aria-label={t.pages.tasks.filterPriority}
              className={FILTER_TRIGGER_CLASS}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {t.pages.tasks.filterPriority}: {t.common.all}
              </SelectItem>
              <SelectItem value="urgent">{t.taskPriority.urgent}</SelectItem>
              <SelectItem value="high">{t.taskPriority.high}</SelectItem>
              <SelectItem value="medium">{t.taskPriority.medium}</SelectItem>
              <SelectItem value="low">{t.taskPriority.low}</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filters.due}
            onValueChange={(v) =>
              setFilters((prev) => ({ ...prev, due: v as TaskDueFilter }))
            }
          >
            <SelectTrigger
              aria-label={t.pages.tasks.filterDue}
              className={FILTER_TRIGGER_CLASS}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {t.pages.tasks.filterDue}: {t.common.all}
              </SelectItem>
              <SelectItem value="overdue">
                {t.pages.tasks.dueOverdue}
              </SelectItem>
              <SelectItem value="today">{t.pages.tasks.dueToday}</SelectItem>
              <SelectItem value="upcoming">
                {t.pages.tasks.dueUpcoming}
              </SelectItem>
              <SelectItem value="no_date">{t.pages.tasks.dueNoDate}</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filters.projectId}
            onValueChange={handleProjectFilterChange}
          >
            <SelectTrigger
              aria-label={t.pages.tasks.filterProject}
              className={FILTER_TRIGGER_CLASS}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {t.pages.tasks.filterProject}: {t.common.all}
              </SelectItem>
              <SelectItem value={UNASSIGNED_SCOPE}>
                {t.pages.tasks.unassignedProject}
              </SelectItem>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {availableTags.length > 0 ? (
            <Select
              value={filters.tag}
              onValueChange={(v) => setFilters((prev) => ({ ...prev, tag: v }))}
            >
              <SelectTrigger
                aria-label={t.pages.tasks.filterTag}
                className={FILTER_TRIGGER_CLASS}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {t.pages.tasks.filterTag}: {t.common.all}
                </SelectItem>
                {availableTags.map((tag) => (
                  <SelectItem key={tag} value={tag}>
                    {tag}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          {hasActiveFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFilters(DEFAULT_TASK_FILTERS)}
              className="shrink-0 rounded-full text-accent-soft-text"
            >
              {t.pages.tasks.clearFilters}
            </Button>
          ) : null}
        </div>
      </div>

      {loading ? (
        <LoadingState label={t.common.loading} rows={4} />
      ) : errorMsg ? (
        <p role="alert" className="text-sm text-danger">
          {errorMsg}
        </p>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={t.pages.tasks.emptyTitle}
          description={t.pages.tasks.emptyDescription}
          action={
            <Button onClick={() => handleOpenNewTask()}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.pages.tasks.createAction}</span>
            </Button>
          }
        />
      ) : visibleTasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={t.pages.tasks.filteredEmptyTitle}
          description={t.pages.tasks.filteredEmptyDescription}
          action={
            <Button
              variant="outline"
              onClick={() => setFilters(DEFAULT_TASK_FILTERS)}
            >
              {t.pages.tasks.clearFilters}
            </Button>
          }
        />
      ) : viewMode === "list" ? (
        <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
          {visibleTasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              project={
                task.projectId ? projectMap.get(task.projectId) : undefined
              }
              statuses={statuses}
              statusMap={statusMap}
              onToggleComplete={handleToggleComplete}
              onEdit={handleOpenEditTask}
              onDuplicate={handleDuplicate}
              onDelete={(target) => setDeleteTarget(target)}
              onStatusChange={handleStatusChange}
            />
          ))}
        </div>
      ) : viewMode === "board" ? (
        <div className="space-y-4">
          <p className="px-1 text-[11.5px] leading-relaxed text-ink-muted">
            {filters.projectId === "all"
              ? t.pages.tasks.board.scopeHintAll
              : t.pages.tasks.board.scopeHintManage}
          </p>
          <div className="space-y-7">
            {orderedBoardSections.map((section) => (
              <TaskBoardSection
                key={section.key}
                project={section.project}
                showHeader={filters.projectId === "all"}
                compact={filters.projectId === "all"}
                tasks={section.tasks}
                allTasks={tasks}
                statuses={statuses}
                statusMap={statusMap}
                projectMap={projectMap}
                cardActions={{
                  onToggleComplete: handleToggleComplete,
                  onEdit: handleOpenEditTask,
                  onDuplicate: handleDuplicate,
                  onDelete: (target) => setDeleteTarget(target),
                  onMoveToStatus: handleStatusChange,
                }}
                onQuickAdd={handleBoardQuickAdd}
                onMoveTask={handleBoardMove}
                onReload={loadWorkspaceData}
              />
            ))}
          </div>
        </div>
      ) : (
        <TaskScheduleView
          tasks={visibleTasks}
          projectMap={projectMap}
          statuses={statuses}
          statusMap={statusMap}
          onToggleComplete={handleToggleComplete}
          onEdit={handleOpenEditTask}
          onDuplicate={handleDuplicate}
          onDelete={(target) => setDeleteTarget(target)}
          onStatusChange={handleStatusChange}
        />
      )}

      <TaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        task={editingTask}
        defaultStatusId={defaultStatusId}
        projects={projects}
        statuses={statuses}
        onSubmit={handleFormSubmit}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={t.pages.tasks.deleteConfirmTitle}
        description={t.pages.tasks.deleteConfirmDescription}
        confirmLabel={t.common.delete}
        variant="danger"
        busy={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
