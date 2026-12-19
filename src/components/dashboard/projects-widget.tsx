"use client";

import { Calendar, FolderKanban, Plus } from "lucide-react";
import Link from "next/link";
import {
  DashboardWidgetCard,
  WidgetActionLink,
} from "@/components/dashboard/dashboard-widget-card";
import { ProjectIconView } from "@/components/projects/project-icon-view";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress";
import type { ProjectOverviewItem } from "@/features/dashboard/dashboard-logic";
import { formatLocalizedDate } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import {
  formatMessage,
  formatNumber,
  formatPercent,
} from "@/lib/i18n/formatters";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";

export interface ProjectsWidgetProps {
  items: ProjectOverviewItem[];
  onCreateProject: () => void;
}

const MAX_VISIBLE_PROJECTS = 4;

export function ProjectsWidget({
  items,
  onCreateProject,
}: ProjectsWidgetProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.overview.projectsWidget;

  return (
    <DashboardWidgetCard
      id="projects_overview"
      action={
        <WidgetActionLink href="/projects">{copy.viewAll}</WidgetActionLink>
      }
    >
      {items.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={copy.emptyTitle}
          description={copy.emptyDescription}
          action={
            <Button size="sm" onClick={onCreateProject}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.pages.projects.createAction}</span>
            </Button>
          }
          className="border-0 bg-transparent px-2 py-8"
        />
      ) : (
        <ul className="space-y-1">
          {items.slice(0, MAX_VISIBLE_PROJECTS).map(({ project, progress }) => {
            const palette = ACCENT_COLOR_STYLES[project.color];
            return (
              <li
                key={project.id}
                className="group rounded-xl px-2.5 py-3 transition-colors hover:bg-surface-subtle/60 first:pt-2"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                      palette.softBg,
                      palette.text
                    )}
                  >
                    <ProjectIconView iconKey={project.icon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <Link
                        href={`/projects/${project.id}`}
                        className="min-w-0 truncate text-[13.5px] font-semibold text-ink transition-colors group-hover:text-accent"
                      >
                        <span dir="auto">{project.name}</span>
                      </Link>
                      <span className="shrink-0 font-display text-base font-semibold tracking-tight text-ink">
                        {formatPercent(progress.percentage, locale)}
                      </span>
                    </div>
                    <ProgressBar
                      value={progress.percentage}
                      label={`${project.name} — ${t.pages.projects.progressLabel}`}
                      className="mt-2 h-1.5 bg-surface-subtle"
                      indicatorClassName={palette.bar}
                    />
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                      <span>
                        {progress.total > 0
                          ? formatMessage(copy.progressSummary, {
                              completed: formatNumber(
                                progress.completed,
                                locale
                              ),
                              total: formatNumber(progress.total, locale),
                            })
                          : copy.noTasksYet}
                      </span>
                      {project.deadline ? (
                        <span className="inline-flex items-center gap-1">
                          <Calendar
                            className="h-3 w-3 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {formatLocalizedDate(
                              project.deadline,
                              locale,
                              "medium"
                            )}
                          </span>
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardWidgetCard>
  );
}
