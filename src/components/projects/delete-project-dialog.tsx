"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLocale } from "@/lib/i18n/context";
import { formatNumber } from "@/lib/i18n/formatters";
import type { DeleteProjectTaskStrategy } from "@/lib/storage/repositories/projects";
import { cn } from "@/lib/utils/cn";

export interface DeleteProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectName: string;
  linkedTaskCount: number;
  busy: boolean;
  onConfirm: (strategy: DeleteProjectTaskStrategy) => Promise<void>;
}

export function DeleteProjectDialog({
  open,
  onOpenChange,
  projectName,
  linkedTaskCount,
  busy,
  onConfirm,
}: DeleteProjectDialogProps) {
  const { locale, dictionary: t } = useLocale();
  const [strategy, setStrategy] =
    useState<DeleteProjectTaskStrategy>("unlink");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t.pages.projects.deleteDialogTitle} ({projectName})
          </DialogTitle>
          <DialogDescription>
            {t.pages.projects.deleteDialogDescription} (
            {t.pages.projects.linkedTasksCount}:{" "}
            {formatNumber(linkedTaskCount, locale)})
          </DialogDescription>
        </DialogHeader>

        {linkedTaskCount > 0 ? (
          <div className="space-y-2" role="radiogroup">
            <label
              className={cn(
                "flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-start transition-colors",
                strategy === "unlink"
                  ? "border-accent bg-accent-soft/40"
                  : "border-border bg-surface-subtle hover:bg-surface-hover"
              )}
            >
              <input
                type="radio"
                name="delete-project-strategy"
                value="unlink"
                checked={strategy === "unlink"}
                onChange={() => setStrategy("unlink")}
                className="mt-1"
              />
              <div>
                <p className="text-sm font-medium text-ink">
                  {t.pages.projects.deleteKeepTasksOption}
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {t.pages.projects.deleteKeepTasksHelp}
                </p>
              </div>
            </label>

            <label
              className={cn(
                "flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-start transition-colors",
                strategy === "delete_tasks"
                  ? "border-danger bg-danger-soft/40"
                  : "border-border bg-surface-subtle hover:bg-surface-hover"
              )}
            >
              <input
                type="radio"
                name="delete-project-strategy"
                value="delete_tasks"
                checked={strategy === "delete_tasks"}
                onChange={() => setStrategy("delete_tasks")}
                className="mt-1"
              />
              <div>
                <p className="text-sm font-medium text-danger">
                  {t.pages.projects.deleteWithTasksOption}
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {t.pages.projects.deleteWithTasksHelp}
                </p>
              </div>
            </label>
          </div>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            {t.common.cancel}
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={busy}
            onClick={() => void onConfirm(strategy)}
          >
            {t.pages.projects.deleteProject}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
