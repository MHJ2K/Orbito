"use client";

import { Plus, Trash2, X } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TimePicker } from "@/components/ui/time-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  buildStatusMap,
  getScopeStatuses,
  getStatusDisplayName,
  getStatusKind,
  resolveStatusIdForKind,
} from "@/features/tasks/task-status-logic";
import { useTranslation } from "@/lib/i18n/context";
import { cn } from "@/lib/utils/cn";
import { createId } from "@/lib/utils/id";
import type {
  Project,
  RecurrenceFrequency,
  RecurrenceRule,
  Subtask,
  Task,
  TaskPriority,
  TaskStatus,
} from "@/types/domain";

export interface TaskFormValues {
  title: string;
  description: string;
  /** Status column id for the selected project or workspace scope. */
  status: string;
  priority: TaskPriority;
  dueDate: string | null;
  scheduledTime: string | null;
  projectId: string | null;
  tags: string[];
  subtasks: Subtask[];
  recurrence: RecurrenceRule | null;
}

export interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task | null;
  defaultProjectId?: string | null;
  defaultStatusId?: string;
  projects: Project[];
  /** Every stored status; the dialog offers the selected project's columns. */
  statuses: readonly TaskStatus[];
  onSubmit: (values: TaskFormValues) => Promise<void>;
}

function resolveScopeStatusId(
  statuses: readonly TaskStatus[],
  projectId: string,
  requestedStatusId: string
): string {
  const scopeProjectId = projectId === "none" ? null : projectId;
  const scoped = getScopeStatuses(statuses, scopeProjectId);
  if (scoped.some((status) => status.id === requestedStatusId)) {
    return requestedStatusId;
  }
  const kind = getStatusKind(requestedStatusId, buildStatusMap(statuses));
  return resolveStatusIdForKind(statuses, scopeProjectId, kind);
}

function TaskFormBody({
  task,
  defaultProjectId,
  defaultStatusId,
  projects,
  statuses,
  onCancel,
  onSubmit,
}: {
  task: Task | null;
  defaultProjectId: string | null;
  defaultStatusId: string;
  projects: Project[];
  statuses: readonly TaskStatus[];
  onCancel: () => void;
  onSubmit: (values: TaskFormValues) => Promise<void>;
}) {
  const t = useTranslation();

  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [projectId, setProjectId] = useState<string>(
    task?.projectId ?? defaultProjectId ?? "none"
  );
  const [statusId, setStatusId] = useState<string>(() =>
    resolveScopeStatusId(
      statuses,
      task?.projectId ?? defaultProjectId ?? "none",
      task?.status ?? defaultStatusId
    )
  );
  const [priority, setPriority] = useState<TaskPriority>(
    task?.priority ?? "medium"
  );
  const [dueDate, setDueDate] = useState(task?.dueDate ?? "");
  const [scheduledTime, setScheduledTime] = useState(task?.scheduledTime ?? "");
  const [tags, setTags] = useState<string[]>(task?.tags ?? []);
  const [tagDraft, setTagDraft] = useState("");
  const [subtasks, setSubtasks] = useState<Subtask[]>(task?.subtasks ?? []);
  const [subtaskDraft, setSubtaskDraft] = useState("");
  const [recurrenceType, setRecurrenceType] = useState<
    RecurrenceFrequency | "none"
  >(task?.recurrence ? task.recurrence.frequency : "none");
  const [recurrenceInterval, setRecurrenceInterval] = useState(
    task?.recurrence?.interval ?? 1
  );
  const [recurrenceWeekdays, setRecurrenceWeekdays] = useState<number[]>(
    task?.recurrence?.weekdays ?? [1, 3, 5]
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleAddTag = () => {
    const cleaned = tagDraft.trim();
    if (!cleaned || tags.includes(cleaned)) {
      setTagDraft("");
      return;
    }
    setTags((prev) => [...prev, cleaned]);
    setTagDraft("");
  };

  const handleAddSubtask = () => {
    const cleaned = subtaskDraft.trim();
    if (!cleaned) return;
    setSubtasks((prev) => [
      ...prev,
      { id: createId(), title: cleaned, completed: false },
    ]);
    setSubtaskDraft("");
  };

  const toggleWeekday = (dayIndex: number) => {
    setRecurrenceWeekdays((prev) => {
      if (prev.includes(dayIndex)) {
        return prev.length > 1 ? prev.filter((d) => d !== dayIndex) : prev;
      }
      return [...prev, dayIndex].sort((a, b) => a - b);
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setErrorMsg(t.quickCreate.titleRequired);
      return;
    }

    const recurrence: RecurrenceRule | null =
      recurrenceType === "none"
        ? null
        : {
            frequency: recurrenceType,
            interval: Math.max(1, recurrenceInterval),
            weekdays:
              recurrenceType === "weekdays" ? recurrenceWeekdays : undefined,
          };

    setSaving(true);
    setErrorMsg(null);
    await onSubmit({
      title: trimmed,
      description: description.trim(),
      status: statusId,
      priority,
      dueDate: dueDate || null,
      scheduledTime: scheduledTime || null,
      projectId: projectId === "none" ? null : projectId,
      tags,
      subtasks,
      recurrence,
    });
    setSaving(false);
  };

  const activeProjects = projects.filter(
    (p) => p.status !== "archived" || p.id === projectId
  );

  const scopeStatuses = useMemo(
    () =>
      getScopeStatuses(statuses, projectId === "none" ? null : projectId),
    [projectId, statuses]
  );

  const handleProjectChange = (nextProjectId: string) => {
    const nextScope = nextProjectId === "none" ? null : nextProjectId;
    const nextStatuses = getScopeStatuses(statuses, nextScope);
    const currentKind = getStatusKind(statusId, buildStatusMap(statuses));
    const nextStatusId = nextStatuses.some((status) => status.id === statusId)
      ? statusId
      : resolveStatusIdForKind(statuses, nextScope, currentKind);
    setProjectId(nextProjectId);
    setStatusId(nextStatusId);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="task-form-title">{t.pages.tasks.titleLabel}</Label>
        <Input
          id="task-form-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t.pages.tasks.titlePlaceholder}
          autoFocus
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="task-form-desc">
          {t.pages.tasks.descriptionLabel}
        </Label>
        <Textarea
          id="task-form-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t.pages.tasks.descriptionPlaceholder}
          className="min-h-20"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="task-form-status">{t.pages.tasks.statusLabel}</Label>
          <Select value={statusId} onValueChange={setStatusId}>
            <SelectTrigger id="task-form-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {scopeStatuses.map((status) => (
                <SelectItem key={status.id} value={status.id}>
                  {getStatusDisplayName(status, t.taskStatus)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-form-priority">
            {t.pages.tasks.priorityLabel}
          </Label>
          <Select
            value={priority}
            onValueChange={(v) => setPriority(v as TaskPriority)}
          >
            <SelectTrigger id="task-form-priority">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="low">{t.taskPriority.low}</SelectItem>
              <SelectItem value="medium">{t.taskPriority.medium}</SelectItem>
              <SelectItem value="high">{t.taskPriority.high}</SelectItem>
              <SelectItem value="urgent">{t.taskPriority.urgent}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="col-span-2 space-y-1.5 sm:col-span-1">
          <Label htmlFor="task-form-project">
            {t.pages.tasks.projectLabel}
          </Label>
          <Select value={projectId} onValueChange={handleProjectChange}>
            <SelectTrigger id="task-form-project">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">
                {t.pages.tasks.unassignedProject}
              </SelectItem>
              {activeProjects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="task-form-due">{t.pages.tasks.dueDateLabel}</Label>
          <DatePicker
            id="task-form-due"
            value={dueDate}
            onChange={setDueDate}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-form-time">
            {t.pages.tasks.scheduledTimeLabel} ({t.common.optional})
          </Label>
          <TimePicker
            id="task-form-time"
            value={scheduledTime}
            onChange={setScheduledTime}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="task-form-recurrence">
          {t.pages.tasks.recurrenceLabel}
        </Label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            value={recurrenceType}
            onValueChange={(v) =>
              setRecurrenceType(v as RecurrenceFrequency | "none")
            }
          >
            <SelectTrigger id="task-form-recurrence">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">
                {t.pages.tasks.recurrenceNone}
              </SelectItem>
              <SelectItem value="daily">
                {t.pages.tasks.recurrenceDaily}
              </SelectItem>
              <SelectItem value="weekly">
                {t.pages.tasks.recurrenceWeekly}
              </SelectItem>
              <SelectItem value="monthly">
                {t.pages.tasks.recurrenceMonthly}
              </SelectItem>
              <SelectItem value="weekdays">
                {t.pages.tasks.recurrenceWeekdays}
              </SelectItem>
            </SelectContent>
          </Select>

          {recurrenceType !== "none" && recurrenceType !== "weekdays" ? (
            <div className="flex items-center gap-2">
              <Label
                htmlFor="task-form-interval"
                className="shrink-0 text-xs text-ink-secondary"
              >
                {t.pages.tasks.recurrenceIntervalLabel}
              </Label>
              <Input
                id="task-form-interval"
                type="number"
                dir="ltr"
                min={1}
                max={365}
                value={recurrenceInterval}
                onChange={(e) =>
                  setRecurrenceInterval(Math.max(1, Number(e.target.value) || 1))
                }
              />
            </div>
          ) : null}
        </div>

        {recurrenceType === "weekdays" ? (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {t.pages.tasks.weekdayShort.map((label, dayIdx) => {
              const selected = recurrenceWeekdays.includes(dayIdx);
              return (
                <button
                  key={dayIdx}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleWeekday(dayIdx)}
                  className={cn(
                    "h-8 min-w-9 rounded-md border px-2 text-xs font-medium transition-colors",
                    selected
                      ? "border-accent bg-accent-soft text-accent-soft-text"
                      : "border-border bg-surface-subtle text-ink-secondary hover:bg-surface-hover"
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="task-form-tag-input">{t.pages.tasks.tagsLabel}</Label>
        <div className="flex gap-2">
          <Input
            id="task-form-tag-input"
            value={tagDraft}
            onChange={(e) => setTagDraft(e.target.value)}
            placeholder={t.pages.tasks.tagsPlaceholder}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddTag();
              }
            }}
          />
          <Button type="button" variant="outline" onClick={handleAddTag}>
            {t.pages.tasks.addTag}
          </Button>
        </div>
        {tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <Badge key={tag} variant="neutral" className="gap-1 pe-1">
                <span dir="auto">{tag}</span>
                <button
                  type="button"
                  aria-label={`${t.common.delete} ${tag}`}
                  onClick={() =>
                    setTags((prev) => prev.filter((item) => item !== tag))
                  }
                  className="rounded p-0.5 text-ink-muted hover:text-ink"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </Badge>
            ))}
          </div>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="task-form-subtask-input">
          {t.pages.tasks.subtasksLabel}
        </Label>
        <div className="flex gap-2">
          <Input
            id="task-form-subtask-input"
            value={subtaskDraft}
            onChange={(e) => setSubtaskDraft(e.target.value)}
            placeholder={t.pages.tasks.subtaskPlaceholder}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddSubtask();
              }
            }}
          />
          <Button type="button" variant="outline" onClick={handleAddSubtask}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.pages.tasks.addSubtask}</span>
          </Button>
        </div>

        {subtasks.length > 0 ? (
          <ul className="space-y-1.5 rounded-2xl border border-border/80 bg-surface-subtle/50 p-2">
            {subtasks.map((sub) => (
              <li
                key={sub.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2 text-xs shadow-sm"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                  <Checkbox
                    checked={sub.completed}
                    onCheckedChange={(checked) =>
                      setSubtasks((prev) =>
                        prev.map((item) =>
                          item.id === sub.id
                            ? { ...item, completed: checked === true }
                            : item
                        )
                      )
                    }
                  />
                  <span
                    className={cn(
                      "truncate",
                      sub.completed && "text-ink-muted line-through"
                    )}
                  >
                    {sub.title}
                  </span>
                </label>
                <button
                  type="button"
                  aria-label={t.pages.tasks.removeSubtask}
                  onClick={() =>
                    setSubtasks((prev) =>
                      prev.filter((item) => item.id !== sub.id)
                    )
                  }
                  className="rounded p-1 text-ink-muted hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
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
          {task ? t.common.save : t.common.create}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TaskFormDialog({
  open,
  onOpenChange,
  task,
  defaultProjectId = null,
  defaultStatusId = "todo",
  projects,
  statuses,
  onSubmit,
}: TaskFormDialogProps) {
  const t = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {task ? t.pages.tasks.editTask : t.pages.tasks.newTask}
          </DialogTitle>
          <DialogDescription>{t.pages.tasks.subtitle}</DialogDescription>
        </DialogHeader>

        {open ? (
          <TaskFormBody
            key={`${task?.id ?? "new"}-${defaultProjectId ?? "none"}-${defaultStatusId}`}
            task={task}
            defaultProjectId={defaultProjectId}
            defaultStatusId={defaultStatusId}
            projects={projects}
            statuses={statuses}
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
