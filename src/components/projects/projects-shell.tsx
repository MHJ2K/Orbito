"use client";

import {
  Archive,
  ArrowRight,
  Calendar,
  Edit3,
  FolderKanban,
  MoreHorizontal,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { DeleteProjectDialog } from "@/components/projects/delete-project-dialog";
import {
  ProjectFormDialog,
  type ProjectFormValues,
} from "@/components/projects/project-form-dialog";
import { DirectionalIcon } from "@/components/shared/directional-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { ProgressBar } from "@/components/ui/progress";
import { SearchInput } from "@/components/ui/search-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  calculateProjectProgress,
  filterProjects,
} from "@/features/projects/project-logic";
import { formatLocalizedDate } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatNumber, formatPercent } from "@/lib/i18n/formatters";
import { ProjectIconView } from "@/components/projects/project-icon-view";
import {
  projectsRepository,
  type DeleteProjectTaskStrategy,
} from "@/lib/storage/repositories/projects";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";
import type { Project, ProjectStatus, Task } from "@/types/domain";

export function ProjectsShell() {
  const { locale, dictionary: t } = useLocale();
  const dataVersion = useUIStore((state) => state.dataVersion);
  const bumpDataVersion = useUIStore((state) => state.bumpDataVersion);
  const showToast = useToastStore((state) => state.showToast);

  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    ProjectStatus | "all" | "non_archived"
  >("non_archived");

  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    const [projectsRes, tasksRes] = await Promise.all([
      projectsRepository.getAll(),
      tasksRepository.getAll(),
    ]);
    if (!projectsRes.ok) {
      setErrorMsg(t.storage.errorGeneric);
      setLoading(false);
      return;
    }
    setProjects(projectsRes.data);
    setTasks(tasksRes.ok ? tasksRes.data : []);
    setErrorMsg(null);
    setLoading(false);
  }, [t.storage.errorGeneric]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([projectsRepository.getAll(), tasksRepository.getAll()])
      .then(([projectsRes, tasksRes]) => {
        if (cancelled) return;
        if (!projectsRes.ok) {
          setErrorMsg(t.storage.errorGeneric);
        } else {
          setProjects(projectsRes.data);
          setTasks(tasksRes.ok ? tasksRes.data : []);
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

  const tasksByProject = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks) {
      if (!task.projectId) continue;
      const list = map.get(task.projectId) ?? [];
      list.push(task);
      map.set(task.projectId, list);
    }
    return map;
  }, [tasks]);

  const visibleProjects = useMemo(
    () => filterProjects(projects, search, statusFilter),
    [projects, search, statusFilter]
  );

  const handleFormSubmit = async (values: ProjectFormValues) => {
    if (editingProject) {
      const res = await projectsRepository.update(editingProject.id, values);
      if (!res.ok) {
        showToast({ title: t.storage.errorGeneric, variant: "danger" });
        return;
      }
      showToast({ title: t.pages.projects.updatedToast, variant: "success" });
    } else {
      const res = await projectsRepository.create(values);
      if (!res.ok) {
        showToast({ title: t.storage.errorGeneric, variant: "danger" });
        return;
      }
      showToast({ title: t.pages.projects.createdToast, variant: "success" });
    }

    setFormOpen(false);
    setEditingProject(null);
    await loadData();
    bumpDataVersion();
  };

  const handleArchiveToggle = async (project: Project) => {
    const nextStatus: ProjectStatus =
      project.status === "archived" ? "active" : "archived";
    const res = await projectsRepository.update(project.id, {
      status: nextStatus,
    });
    if (!res.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }
    showToast({
      title:
        nextStatus === "archived"
          ? t.pages.projects.archivedToast
          : t.pages.projects.updatedToast,
      variant: "success",
    });
    await loadData();
    bumpDataVersion();
  };

  const handleConfirmDelete = async (strategy: DeleteProjectTaskStrategy) => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await projectsRepository.deleteProject(
      deleteTarget.id,
      strategy
    );
    setDeleting(false);
    setDeleteTarget(null);

    if (!res.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }
    showToast({ title: t.pages.projects.deletedToast, variant: "success" });
    await loadData();
    bumpDataVersion();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.pages.projects.title}
        description={t.pages.projects.subtitle}
        actions={
          <Button
            onClick={() => {
              setEditingProject(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.pages.projects.createAction}</span>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-surface p-3 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder={t.pages.projects.searchPlaceholder}
          aria-label={t.pages.projects.searchPlaceholder}
          className="w-full sm:max-w-sm"
        />

        <Select
          value={statusFilter}
          onValueChange={(v) =>
            setStatusFilter(v as ProjectStatus | "all" | "non_archived")
          }
        >
          <SelectTrigger
            aria-label={t.pages.projects.statusLabel}
            className="h-9 w-full rounded-xl border-border/70 bg-surface-subtle/50 text-xs font-semibold sm:w-48"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="non_archived">
              {t.pages.projects.filterActiveOnly}
            </SelectItem>
            <SelectItem value="all">
              {t.pages.projects.filterAllStatuses}
            </SelectItem>
            <SelectItem value="not_started">
              {t.projectStatus.not_started}
            </SelectItem>
            <SelectItem value="active">{t.projectStatus.active}</SelectItem>
            <SelectItem value="on_hold">{t.projectStatus.on_hold}</SelectItem>
            <SelectItem value="completed">
              {t.projectStatus.completed}
            </SelectItem>
            <SelectItem value="archived">{t.projectStatus.archived}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <LoadingState label={t.common.loading} rows={3} />
      ) : errorMsg ? (
        <p role="alert" className="text-sm text-danger">
          {errorMsg}
        </p>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={t.pages.projects.emptyTitle}
          description={t.pages.projects.emptyDescription}
          action={
            <Button
              onClick={() => {
                setEditingProject(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.pages.projects.createAction}</span>
            </Button>
          }
        />
      ) : visibleProjects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={t.pages.projects.filteredEmptyTitle}
          description={t.pages.projects.filteredEmptyDescription}
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
            >
              {t.pages.tasks.clearFilters}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {visibleProjects.map((project, index) => {
            const projectTasks = tasksByProject.get(project.id) ?? [];
            const progress = calculateProjectProgress(projectTasks);
            const colorStyle = ACCENT_COLOR_STYLES[project.color];

            return (
              <article
                key={project.id}
                style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
                className="group relative flex min-h-[260px] animate-rise flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-card transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-border-strong hover:shadow-lift sm:p-6"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-0 top-0 h-[3px] opacity-85",
                    colorStyle.bar
                  )}
                />

                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "flex h-12 w-12 shrink-0 items-center justify-center rounded-[15px] transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3",
                          colorStyle.softBg,
                          colorStyle.text
                        )}
                      >
                        <ProjectIconView iconKey={project.icon} className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <Link
                          href={`/projects/${project.id}`}
                          className="block truncate font-display text-[17px] font-semibold tracking-[-0.02em] text-ink transition-colors hover:text-accent"
                        >
                          <span dir="auto">{project.name}</span>
                        </Link>
                        <Badge variant="neutral" className="mt-1.5">
                          {t.projectStatus[project.status]}
                        </Badge>
                      </div>
                    </div>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`${t.common.actions}: ${project.name}`}
                          className="h-8 w-8 shrink-0 rounded-lg text-ink-muted"
                        >
                          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => {
                            setEditingProject(project);
                            setFormOpen(true);
                          }}
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.common.edit}</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => void handleArchiveToggle(project)}
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {project.status === "archived"
                              ? t.common.restore
                              : t.common.archive}
                          </span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onSelect={() => setDeleteTarget(project)}
                          className="text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.common.delete}</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {project.description ? (
                    <p
                      className="line-clamp-2 min-h-[2.6em] text-[13px] leading-relaxed text-ink-secondary"
                      dir="auto"
                    >
                      {project.description}
                    </p>
                  ) : (
                    <div className="min-h-[2.6em]" aria-hidden="true" />
                  )}

                  <div className="space-y-2">
                    <div className="flex items-end justify-between gap-3">
                      <span className="text-xs text-ink-secondary">
                        {formatNumber(progress.completed, locale)}/
                        {formatNumber(progress.total, locale)}{" "}
                        {t.pages.projects.completedTasksLabel}
                      </span>
                      <span className="font-display text-[1.7rem] font-semibold leading-none tracking-[-0.04em] text-ink">
                        {formatPercent(progress.percentage, locale)}
                      </span>
                    </div>
                    <ProgressBar
                      value={progress.percentage}
                      label={`${project.name} ${t.pages.projects.progressLabel}`}
                      indicatorClassName={colorStyle.bar}
                    />
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-border/70 pt-4 text-xs">
                  {project.deadline ? (
                    <span className="inline-flex items-center gap-1.5 text-ink-muted">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {formatLocalizedDate(project.deadline, locale, "short")}
                      </span>
                    </span>
                  ) : (
                    <span />
                  )}

                  <Link
                    href={`/projects/${project.id}`}
                    className="group/link inline-flex items-center gap-1.5 rounded-full bg-surface-subtle/70 px-3 py-1.5 text-xs font-bold text-ink transition-colors duration-200 hover:bg-inverse hover:text-inverse-ink"
                  >
                    <span>{t.pages.projects.openProject}</span>
                    <DirectionalIcon icon={ArrowRight} className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ProjectFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        project={editingProject}
        onSubmit={handleFormSubmit}
      />

      <DeleteProjectDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        projectName={deleteTarget?.name ?? ""}
        linkedTaskCount={
          deleteTarget ? (tasksByProject.get(deleteTarget.id)?.length ?? 0) : 0
        }
        busy={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
