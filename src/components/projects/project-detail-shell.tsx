"use client";

import {
  Archive,
  ArrowLeft,
  Calendar,
  Edit3,
  FolderKanban,
  Kanban,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { DeleteProjectDialog } from "@/components/projects/delete-project-dialog";
import { ProjectIconView } from "@/components/projects/project-icon-view";
import {
  ProjectFormDialog,
  type ProjectFormValues,
} from "@/components/projects/project-form-dialog";
import { ProjectWorkspaceNav } from "@/components/projects/project-workspace-nav";
import { DirectionalIcon } from "@/components/shared/directional-icon";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { calculateProjectProgress } from "@/features/projects/project-logic";
import { buildStatusMap } from "@/features/tasks/task-status-logic";
import {
  formatLocalizedDate,
  formatLocalizedTimestamp,
  getTodayISODate,
} from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatNumber, formatPercent } from "@/lib/i18n/formatters";
import {
  projectsRepository,
  type DeleteProjectTaskStrategy,
} from "@/lib/storage/repositories/projects";
import { taskStatusesRepository } from "@/lib/storage/repositories/task-statuses";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";
import type { Project, ProjectStatus, Task, TaskStatus } from "@/types/domain";

export function ProjectDetailShell({ projectId }: { projectId: string }) {
  const router = useRouter();
  const { locale, dictionary: t } = useLocale();
  const dataVersion = useUIStore((state) => state.dataVersion);
  const bumpDataVersion = useUIStore((state) => state.bumpDataVersion);
  const showToast = useToastStore((state) => state.showToast);

  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<Project | null>(null);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [statuses, setStatuses] = useState<TaskStatus[]>([]);

  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);

  const loadData = useCallback(async () => {
    const [projectRes, tasksRes, statusesRes] = await Promise.all([
      projectsRepository.getById(projectId),
      tasksRepository.getAll(),
      taskStatusesRepository.getAll(),
    ]);
    setProject(projectRes.ok ? projectRes.data : null);
    setAllTasks(tasksRes.ok ? tasksRes.data : []);
    setStatuses(statusesRes.ok ? statusesRes.data : []);
    setLoading(false);
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      projectsRepository.getById(projectId),
      tasksRepository.getAll(),
      taskStatusesRepository.getAll(),
    ])
      .then(([projectRes, tasksRes, statusesRes]) => {
        if (cancelled) return;
        setProject(projectRes.ok ? projectRes.data : null);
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

  const projectTasks = useMemo(
    () => allTasks.filter((task) => task.projectId === projectId),
    [allTasks, projectId]
  );

  const statusMap = useMemo(() => buildStatusMap(statuses), [statuses]);

  const progress = useMemo(
    () =>
      calculateProjectProgress(projectTasks, getTodayISODate(), statusMap),
    [projectTasks, statusMap]
  );

  const handleStatusChange = async (nextStatus: ProjectStatus) => {
    if (!project) return;
    const res = await projectsRepository.update(project.id, {
      status: nextStatus,
    });
    if (!res.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }
    showToast({ title: t.pages.projects.updatedToast, variant: "success" });
    await loadData();
    bumpDataVersion();
  };

  const handleProjectUpdate = async (values: ProjectFormValues) => {
    if (!project) return;
    const res = await projectsRepository.update(project.id, values);
    if (!res.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }
    setProjectFormOpen(false);
    showToast({ title: t.pages.projects.updatedToast, variant: "success" });
    await loadData();
    bumpDataVersion();
  };

  const handleConfirmDeleteProject = async (
    strategy: DeleteProjectTaskStrategy
  ) => {
    if (!project) return;
    setDeletingProject(true);
    const res = await projectsRepository.deleteProject(project.id, strategy);
    setDeletingProject(false);
    setDeleteProjectOpen(false);
    if (!res.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }
    showToast({ title: t.pages.projects.deletedToast, variant: "success" });
    bumpDataVersion();
    router.push("/projects");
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
  const boardHref = `/projects/${project.id}/board`;

  return (
    <div>
      <PageHeader
        title={project.name}
        description={project.description || undefined}
        breadcrumbs={[
          { label: t.nav.projects, href: "/projects" },
          { label: project.name },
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
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild>
              <Link href={boardHref}>
                <Kanban className="h-4 w-4" aria-hidden="true" />
                <span>{t.pages.projects.openBoard}</span>
              </Link>
            </Button>
            <Button variant="outline" onClick={() => setProjectFormOpen(true)}>
              <Edit3 className="h-4 w-4" aria-hidden="true" />
              <span>{t.common.edit}</span>
            </Button>
          </div>
        }
      />

      <ProjectWorkspaceNav projectId={projectId} />

      <div className="mt-5 grid gap-5 lg:grid-cols-3 lg:gap-6">
        <div className="space-y-6 lg:col-span-2">
          <Card className="relative overflow-hidden">
            <span
              aria-hidden="true"
              className={cn("absolute inset-x-0 top-0 h-[3px]", colorStyle.bar)}
            />
            <CardContent className="space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <span
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-[15px]",
                      colorStyle.softBg,
                      colorStyle.text
                    )}
                  >
                    <ProjectIconView
                      iconKey={project.icon}
                      className="h-5 w-5"
                    />
                  </span>
                  <div>
                    <CardTitle>{t.pages.projects.progressLabel}</CardTitle>
                    <p className="mt-0.5 text-[13px] text-ink-secondary">
                      {formatNumber(progress.completed, locale)}/
                      {formatNumber(progress.total, locale)}{" "}
                      {t.pages.projects.completedTasksLabel}
                    </p>
                  </div>
                </div>
                <span className="font-display text-[2.75rem] font-semibold leading-none tracking-[-0.05em] text-ink">
                  {formatPercent(progress.percentage, locale)}
                </span>
              </div>
              <ProgressBar
                value={progress.percentage}
                label={t.pages.projects.progressLabel}
                className="h-2.5"
                indicatorClassName={colorStyle.bar}
              />
              <dl className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-surface-subtle/60 p-3.5">
                  <dt className="text-ink-secondary">
                    {t.pages.projects.completedTasksLabel}
                  </dt>
                  <dd className="mt-1.5 font-display text-xl font-semibold leading-none text-ink">
                    {formatNumber(progress.completed, locale)}
                  </dd>
                </div>
                <div className="rounded-xl bg-surface-subtle/60 p-3.5">
                  <dt className="text-ink-secondary">
                    {t.pages.projects.remainingTasksLabel}
                  </dt>
                  <dd className="mt-1.5 font-display text-xl font-semibold leading-none text-ink">
                    {formatNumber(progress.remaining, locale)}
                  </dd>
                </div>
                <div className="rounded-xl bg-surface-subtle/60 p-3.5">
                  <dt className="text-ink-secondary">
                    {t.pages.projects.overdueTasksLabel}
                  </dt>
                  <dd
                    className={cn(
                      "mt-1.5 font-display text-xl font-semibold leading-none",
                      progress.overdue > 0 ? "text-danger" : "text-ink"
                    )}
                  >
                    {formatNumber(progress.overdue, locale)}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t.pages.projects.activitySummaryTitle}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="divide-y divide-border/60 overflow-hidden rounded-xl bg-surface-subtle/50 px-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="text-ink-secondary">
                    {t.pages.projects.createdLabel}
                  </dt>
                  <dd className="font-semibold text-ink">
                    {formatLocalizedTimestamp(project.createdAt, locale)}
                  </dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="text-ink-secondary">
                    {t.pages.projects.updatedLabel}
                  </dt>
                  <dd className="font-semibold text-ink">
                    {formatLocalizedTimestamp(project.updatedAt, locale)}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>{t.pages.projects.projectSettingsTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <span className="eyebrow block text-[10px]">
                  {t.pages.projects.statusLabel}
                </span>
                <Select
                  value={project.status}
                  onValueChange={(value) =>
                    void handleStatusChange(value as ProjectStatus)
                  }
                >
                  <SelectTrigger
                    aria-label={t.pages.projects.statusLabel}
                    className="h-10 rounded-xl bg-surface-subtle/40 font-medium"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="not_started">
                      {t.projectStatus.not_started}
                    </SelectItem>
                    <SelectItem value="active">
                      {t.projectStatus.active}
                    </SelectItem>
                    <SelectItem value="on_hold">
                      {t.projectStatus.on_hold}
                    </SelectItem>
                    <SelectItem value="completed">
                      {t.projectStatus.completed}
                    </SelectItem>
                    <SelectItem value="archived">
                      {t.projectStatus.archived}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <dl className="divide-y divide-border/60 overflow-hidden rounded-xl bg-surface-subtle/50 px-3.5 text-xs">
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-ink-secondary">
                    {t.pages.projects.startDateLabel}
                  </dt>
                  <dd className="font-semibold text-ink">
                    {formatLocalizedDate(project.startDate, locale, "medium")}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="inline-flex items-center gap-1.5 text-ink-secondary">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.pages.projects.deadlineLabel}</span>
                  </dt>
                  <dd className="font-semibold text-ink">
                    {project.deadline
                      ? formatLocalizedDate(project.deadline, locale, "medium")
                      : t.common.none}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-ink-secondary">
                    {t.pages.projects.linkedTasksCount}
                  </dt>
                  <dd className="font-semibold text-ink">
                    {formatNumber(projectTasks.length, locale)}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-col gap-2 pt-1">
                <Button
                  variant="outline"
                  onClick={() =>
                    void handleStatusChange(
                      project.status === "archived" ? "active" : "archived"
                    )
                  }
                  className="w-full justify-start rounded-xl"
                >
                  <Archive className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {project.status === "archived"
                      ? t.common.restore
                      : t.common.archive}
                  </span>
                </Button>

                <Button
                  variant="outline"
                  onClick={() => setDeleteProjectOpen(true)}
                  className="w-full justify-start rounded-xl text-danger hover:border-danger/30 hover:bg-danger-soft"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t.pages.projects.deleteProject}</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ProjectFormDialog
        open={projectFormOpen}
        onOpenChange={setProjectFormOpen}
        project={project}
        onSubmit={handleProjectUpdate}
      />

      <DeleteProjectDialog
        open={deleteProjectOpen}
        onOpenChange={setDeleteProjectOpen}
        projectName={project.name}
        linkedTaskCount={projectTasks.length}
        busy={deletingProject}
        onConfirm={handleConfirmDeleteProject}
      />
    </div>
  );
}
