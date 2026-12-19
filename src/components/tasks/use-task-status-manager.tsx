"use client";

import { useCallback, useState, type ReactNode } from "react";
import { DeleteTaskStatusDialog } from "@/components/tasks/delete-task-status-dialog";
import {
  TaskStatusDialog,
  type TaskStatusFormValues,
} from "@/components/tasks/task-status-dialog";
import {
  getScopeStatuses,
  getStatusMoveDelta,
} from "@/features/tasks/task-status-logic";
import { useLocale } from "@/lib/i18n/context";
import { taskStatusesRepository } from "@/lib/storage/repositories/task-statuses";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";
import type { Task, TaskStatus } from "@/types/domain";

export interface UseTaskStatusManagerOptions {
  /** Null manages the workspace defaults used by tasks without a project. */
  scopeProjectId: string | null;
  statuses: readonly TaskStatus[];
  tasks: readonly Task[];
  reload: () => Promise<void>;
}

export interface TaskStatusManager {
  dialogs: ReactNode;
  openCreateStatus: () => void;
  openEditStatus: (status: TaskStatus) => void;
  openDeleteStatus: (status: TaskStatus) => void;
  moveStatus: (status: TaskStatus, direction: "left" | "right") => void;
}

/**
 * Shared column management for project boards and the workspace default
 * board: create, edit, reorder and delete statuses with safe task
 * reassignment and localized feedback.
 */
export function useTaskStatusManager({
  scopeProjectId,
  statuses,
  tasks,
  reload,
}: UseTaskStatusManagerOptions): TaskStatusManager {
  const { locale, dictionary: t } = useLocale();
  const showToast = useToastStore((state) => state.showToast);
  const bumpDataVersion = useUIStore((state) => state.bumpDataVersion);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingStatus, setEditingStatus] = useState<TaskStatus | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaskStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const scopeStatuses = getScopeStatuses(statuses, scopeProjectId);

  const openCreateStatus = useCallback(() => {
    setEditingStatus(null);
    setDialogOpen(true);
  }, []);

  const openEditStatus = useCallback((status: TaskStatus) => {
    setEditingStatus(status);
    setDialogOpen(true);
  }, []);

  const openDeleteStatus = useCallback((status: TaskStatus) => {
    setDeleteTarget(status);
  }, []);

  const handleStatusSubmit = useCallback(
    async (values: TaskStatusFormValues): Promise<string | null> => {
      const copy = t.pages.tasks.statusDialog;
      const result = editingStatus
        ? await taskStatusesRepository.update(editingStatus.id, {
            name: values.name,
            color: values.color,
            kind: values.kind,
          })
        : await taskStatusesRepository.create({
            projectId: scopeProjectId,
            name: values.name ?? "",
            color: values.color,
            kind: values.kind,
          });

      if (!result.ok) {
        const message = result.error.message;
        if (message.includes("already exists")) return copy.duplicateName;
        if (message.includes("completed")) return copy.kindDoneLockedHint;
        if (message.includes("column name")) return copy.nameRequired;
        return t.storage.errorGeneric;
      }

      setDialogOpen(false);
      setEditingStatus(null);
      showToast({
        title: editingStatus ? copy.updatedToast : copy.createdToast,
        variant: "success",
      });
      await reload();
      bumpDataVersion();
      return null;
    },
    [bumpDataVersion, editingStatus, reload, scopeProjectId, showToast, t]
  );

  const handleDeleteConfirm = useCallback(
    async (destinationId: string): Promise<string | null> => {
      if (!deleteTarget) return null;
      const deleteCopy = t.pages.tasks.deleteStatusDialog;
      setBusy(true);
      const result = await taskStatusesRepository.deleteAndReassign(
        deleteTarget.id,
        destinationId
      );
      setBusy(false);

      if (!result.ok) {
        if (result.error.message.includes("at least one open")) {
          return deleteCopy.blockedDescription;
        }
        return t.storage.errorGeneric;
      }

      setDeleteTarget(null);
      showToast({ title: deleteCopy.deletedToast });
      await reload();
      bumpDataVersion();
      return null;
    },
    [bumpDataVersion, deleteTarget, reload, showToast, t]
  );

  const moveStatus = useCallback(
    (status: TaskStatus, direction: "left" | "right") => {
      const dir = locale === "fa" ? "rtl" : "ltr";
      const delta = getStatusMoveDelta(direction, dir);
      void taskStatusesRepository.move(status.id, delta).then(async (result) => {
        if (!result.ok) {
          showToast({ title: t.storage.errorGeneric, variant: "danger" });
          return;
        }
        await reload();
        bumpDataVersion();
      });
    },
    [bumpDataVersion, locale, reload, showToast, t.storage.errorGeneric]
  );

  const deleteTaskCount = deleteTarget
    ? tasks.filter((task) => task.status === deleteTarget.id).length
    : 0;

  const dialogs = (
    <>
      <TaskStatusDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingStatus(null);
        }}
        status={editingStatus}
        existingStatuses={scopeStatuses}
        onSubmit={handleStatusSubmit}
      />
      <DeleteTaskStatusDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        status={deleteTarget}
        statuses={scopeStatuses}
        taskCount={deleteTaskCount}
        busy={busy}
        onConfirm={handleDeleteConfirm}
      />
    </>
  );

  return {
    dialogs,
    openCreateStatus,
    openEditStatus,
    openDeleteStatus,
    moveStatus,
  };
}
