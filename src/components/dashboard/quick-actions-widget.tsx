"use client";

import {
  CheckSquare,
  FileText,
  FolderKanban,
  Plus,
  Repeat,
} from "lucide-react";
import { DashboardWidgetCard } from "@/components/dashboard/dashboard-widget-card";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils/cn";
import type { QuickCreateTab } from "@/stores/ui-store";

export interface QuickActionsWidgetProps {
  onQuickCreate: (tab: QuickCreateTab) => void;
}

const ACTION_TONES: Record<QuickCreateTab, string> = {
  task: "bg-accent-soft text-accent-soft-text",
  project:
    "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
  habit: "bg-success-soft text-success",
  note: "bg-info-soft text-info",
};

export function QuickActionsWidget({ onQuickCreate }: QuickActionsWidgetProps) {
  const t = useLocale().dictionary;

  const actions: Array<{
    tab: QuickCreateTab;
    label: string;
    icon: typeof CheckSquare;
  }> = [
    {
      tab: "task",
      label: t.pages.overview.quickActions.newTask,
      icon: CheckSquare,
    },
    {
      tab: "project",
      label: t.pages.overview.quickActions.newProject,
      icon: FolderKanban,
    },
    {
      tab: "habit",
      label: t.pages.overview.quickActions.newHabit,
      icon: Repeat,
    },
    {
      tab: "note",
      label: t.pages.overview.quickActions.newNote,
      icon: FileText,
    },
  ];

  return (
    <DashboardWidgetCard id="quick_actions">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.tab}
              type="button"
              onClick={() => onQuickCreate(action.tab)}
              className="group flex items-center gap-3.5 rounded-2xl border border-border/80 bg-surface-subtle/25 p-3.5 text-start transition-[transform,border-color,background-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-border-strong hover:bg-surface hover:shadow-card active:scale-[0.985]"
            >
              <span
                className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                  ACTION_TONES[action.tab]
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-ink">
                {action.label}
              </span>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-ink-muted transition-[background-color,color,transform] duration-200 group-hover:bg-inverse group-hover:text-inverse-ink ltr:group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>
    </DashboardWidgetCard>
  );
}
