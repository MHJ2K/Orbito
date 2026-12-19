"use client";

import { AlertTriangle, Info } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  canDeleteStatus,
  getStatusDeleteDestinations,
  getStatusDisplayName,
} from "@/features/tasks/task-status-logic";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/formatters";
import type { TaskStatus } from "@/types/domain";

export interface DeleteTaskStatusDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  status: TaskStatus | null;
  statuses: readonly TaskStatus[];
  taskCount: number;
  busy?: boolean;
  onConfirm: (destinationId: string) => Promise<string | null>;
}

function DeleteTaskStatusBody({
  status,
  statuses,
  taskCount,
  busy,
  onCancel,
  onConfirm,
}: {
  status: TaskStatus;
  statuses: readonly TaskStatus[];
  taskCount: number;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (destinationId: string) => Promise<string | null>;
}) {
  const { dictionary: t } = useLocale();
  const copy = t.pages.tasks.deleteStatusDialog;
  const destinations = getStatusDeleteDestinations(statuses, status.id);
  const canDelete = canDeleteStatus(statuses, status.id);

  const [destinationId, setDestinationId] = useState(
    destinations[0]?.id ?? ""
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (!canDelete) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl bg-surface-subtle/60 p-3.5 text-[13px] leading-relaxed text-ink-secondary">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-warning"
            aria-hidden="true"
          />
          <p>{copy.blockedDescription}</p>
        </div>
        <DialogFooter>
          <Button type="button" onClick={onCancel}>
            {t.common.close}
          </Button>
        </DialogFooter>
      </div>
    );
  }

  const selectedDestination = destinations.find(
    (item) => item.id === destinationId
  );
  const deletingCompletedColumn = status.kind === "done";

  const handleConfirm = async () => {
    if (!destinationId) {
      setErrorMsg(copy.destinationRequired);
      return;
    }
    setDeleting(true);
    setErrorMsg(null);
    const submitError = await onConfirm(destinationId);
    setDeleting(false);
    if (submitError) {
      setErrorMsg(submitError);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5 rounded-2xl bg-surface-subtle/60 p-3.5 text-[13px] leading-relaxed text-ink-secondary">
        <p>{copy.description}</p>
        {taskCount === 0 ? (
          <p className="text-xs text-ink-muted">{copy.noTasks}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="delete-status-destination">{copy.destinationLabel}</Label>
        <Select value={destinationId} onValueChange={setDestinationId}>
          <SelectTrigger id="delete-status-destination">
            <SelectValue placeholder={copy.destinationPlaceholder} />
          </SelectTrigger>
          <SelectContent>
            {destinations.map((destination) => (
              <SelectItem key={destination.id} value={destination.id}>
                {getStatusDisplayName(destination, t.taskStatus)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {deletingCompletedColumn && selectedDestination ? (
        <div className="flex items-start gap-2.5 rounded-xl bg-accent-soft/60 px-3.5 py-3 text-xs leading-relaxed text-accent-soft-text">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            {formatMessage(copy.donePromoteNote, {
              destination: getStatusDisplayName(
                selectedDestination,
                t.taskStatus
              ),
            })}
          </p>
        </div>
      ) : null}

      {errorMsg ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {errorMsg}
        </p>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={deleting || busy}
        >
          {t.common.cancel}
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={() => void handleConfirm()}
          disabled={deleting || busy || !destinationId}
        >
          {t.common.delete}
        </Button>
      </DialogFooter>
    </div>
  );
}

export function DeleteTaskStatusDialog({
  open,
  onOpenChange,
  status,
  statuses,
  taskCount,
  busy = false,
  onConfirm,
}: DeleteTaskStatusDialogProps) {
  const { dictionary: t } = useLocale();
  const copy = t.pages.tasks.deleteStatusDialog;

  if (!status) return null;

  const statusLabel = getStatusDisplayName(status, t.taskStatus);
  const canDelete = canDeleteStatus(statuses, status.id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {canDelete
              ? formatMessage(copy.title, { name: statusLabel })
              : copy.blockedTitle}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {canDelete ? copy.description : copy.blockedDescription}
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <DeleteTaskStatusBody
            key={status.id}
            status={status}
            statuses={statuses}
            taskCount={taskCount}
            busy={busy}
            onCancel={() => onOpenChange(false)}
            onConfirm={onConfirm}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
