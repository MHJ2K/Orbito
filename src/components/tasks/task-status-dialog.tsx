"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getStatusDisplayName } from "@/features/tasks/task-status-logic";
import { useLocale } from "@/lib/i18n/context";
import { ACCENT_COLORS, ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import type {
  AccentColor,
  TaskStatus,
  TaskStatusKind,
} from "@/types/domain";

export interface TaskStatusFormValues {
  /** Omitted when editing without renaming so preset localization survives. */
  name?: string;
  color: AccentColor;
  kind: TaskStatusKind;
}

export interface TaskStatusDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  status: TaskStatus | null;
  existingStatuses: readonly TaskStatus[];
  onSubmit: (values: TaskStatusFormValues) => Promise<string | null>;
}

function TaskStatusFormBody({
  status,
  existingStatuses,
  onCancel,
  onSubmit,
}: {
  status: TaskStatus | null;
  existingStatuses: readonly TaskStatus[];
  onCancel: () => void;
  onSubmit: (values: TaskStatusFormValues) => Promise<string | null>;
}) {
  const { dictionary: t } = useLocale();
  const copy = t.pages.tasks.statusDialog;
  const taskStatusCopy = t.taskStatus;

  const initialDisplayName = status
    ? getStatusDisplayName(status, taskStatusCopy)
    : "";
  const isCompletedColumn = status?.kind === "done";

  const [name, setName] = useState(initialDisplayName);
  const [color, setColor] = useState<AccentColor>(status?.color ?? "indigo");
  const [kind, setKind] = useState<TaskStatusKind>(
    status?.kind ?? "in_progress"
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg(copy.nameRequired);
      return;
    }

    const normalized = trimmed.toLowerCase();
    const duplicate = existingStatuses.some(
      (item) =>
        item.id !== status?.id &&
        getStatusDisplayName(item, taskStatusCopy)
          .trim()
          .toLowerCase() === normalized
    );
    if (duplicate) {
      setErrorMsg(copy.duplicateName);
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    const shouldSendName =
      !status ||
      trimmed !== initialDisplayName.trim() ||
      kind !== status.kind;

    const submitError = await onSubmit({
      name: shouldSendName ? trimmed : undefined,
      color,
      kind,
    });

    setSaving(false);
    if (submitError) {
      setErrorMsg(submitError);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="task-status-name">{copy.nameLabel}</Label>
        <Input
          id="task-status-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={copy.namePlaceholder}
          maxLength={60}
          autoFocus
        />
      </div>

      <div className="space-y-2">
        <Label>{copy.colorLabel}</Label>
        <div className="flex flex-wrap gap-2">
          {ACCENT_COLORS.map((option) => (
            <button
              key={option}
              type="button"
              aria-label={t.colorNames[option]}
              aria-pressed={color === option}
              onClick={() => setColor(option)}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full border transition-transform",
                color === option
                  ? "border-ink ring-2 ring-accent ring-offset-1 ring-offset-surface"
                  : "border-border hover:scale-105"
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "h-5 w-5 rounded-full",
                  ACCENT_COLOR_STYLES[option].dot
                )}
              />
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="task-status-kind">{copy.kindLabel}</Label>
        <Select
          value={kind}
          onValueChange={(value) => setKind(value as TaskStatusKind)}
        >
          <SelectTrigger id="task-status-kind">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todo" disabled={isCompletedColumn}>
              {copy.kindTodo}
            </SelectItem>
            <SelectItem value="in_progress" disabled={isCompletedColumn}>
              {copy.kindInProgress}
            </SelectItem>
            <SelectItem value="done">{copy.kindDone}</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-[11px] leading-relaxed text-ink-muted">
          {isCompletedColumn ? copy.kindDoneLockedHint : copy.kindHint}
        </p>
      </div>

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
          disabled={saving}
        >
          {t.common.cancel}
        </Button>
        <Button type="submit" disabled={saving}>
          {status ? t.common.save : t.common.create}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TaskStatusDialog({
  open,
  onOpenChange,
  status,
  existingStatuses,
  onSubmit,
}: TaskStatusDialogProps) {
  const { dictionary: t } = useLocale();
  const copy = t.pages.tasks.statusDialog;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {status ? copy.editTitle : copy.newTitle}
          </DialogTitle>
          <DialogDescription>
            {status ? copy.editDescription : copy.newDescription}
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <TaskStatusFormBody
            key={status?.id ?? "new"}
            status={status}
            existingStatuses={existingStatuses}
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
