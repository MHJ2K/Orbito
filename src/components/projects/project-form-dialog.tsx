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
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ProjectIconView } from "@/components/projects/project-icon-view";
import { getTodayISODate } from "@/lib/dates/format";
import { useTranslation } from "@/lib/i18n/context";
import { ACCENT_COLORS, ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import { PROJECT_ICON_KEYS } from "@/lib/utils/project-icons";
import type { AccentColor, Project, ProjectStatus } from "@/types/domain";

export interface ProjectFormValues {
  name: string;
  description: string;
  color: AccentColor;
  icon: string;
  status: ProjectStatus;
  startDate: string;
  deadline: string | null;
}

export interface ProjectFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
  onSubmit: (values: ProjectFormValues) => Promise<void>;
}

function ProjectFormBody({
  project,
  onCancel,
  onSubmit,
}: {
  project: Project | null;
  onCancel: () => void;
  onSubmit: (values: ProjectFormValues) => Promise<void>;
}) {
  const t = useTranslation();

  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [color, setColor] = useState<AccentColor>(project?.color ?? "indigo");
  const [icon, setIcon] = useState<string>(project?.icon ?? "folder");
  const [status, setStatus] = useState<ProjectStatus>(
    project?.status ?? "active"
  );
  const [startDate, setStartDate] = useState(
    project?.startDate ?? getTodayISODate()
  );
  const [deadline, setDeadline] = useState(project?.deadline ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleStartDateChange = (nextStartDate: string) => {
    setStartDate(nextStartDate);
    if (nextStartDate && deadline && deadline < nextStartDate) {
      setDeadline(nextStartDate);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg(t.pages.projects.nameRequired);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    await onSubmit({
      name: trimmed,
      description: description.trim(),
      color,
      icon,
      status,
      startDate: startDate || getTodayISODate(),
      deadline: deadline || null,
    });
    setSaving(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="project-form-name">{t.pages.projects.nameLabel}</Label>
        <Input
          id="project-form-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.pages.projects.namePlaceholder}
          autoFocus
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="project-form-desc">
          {t.pages.projects.descriptionLabel}
        </Label>
        <Textarea
          id="project-form-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t.pages.projects.descriptionPlaceholder}
          className="min-h-20"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="project-form-status">
            {t.pages.projects.statusLabel}
          </Label>
          <Select
            value={status}
            onValueChange={(v) => setStatus(v as ProjectStatus)}
          >
            <SelectTrigger id="project-form-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="not_started">
                {t.projectStatus.not_started}
              </SelectItem>
              <SelectItem value="active">{t.projectStatus.active}</SelectItem>
              <SelectItem value="on_hold">{t.projectStatus.on_hold}</SelectItem>
              <SelectItem value="completed">
                {t.projectStatus.completed}
              </SelectItem>
              <SelectItem value="archived">
                {t.projectStatus.archived}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="project-form-start">
            {t.pages.projects.startDateLabel}
          </Label>
          <DatePicker
            id="project-form-start"
            value={startDate}
            onChange={handleStartDateChange}
            clearable={false}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="project-form-deadline">
            {t.pages.projects.deadlineLabel} ({t.common.optional})
          </Label>
          <DatePicker
            id="project-form-deadline"
            min={startDate || undefined}
            value={deadline}
            onChange={setDeadline}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>{t.pages.projects.colorLabel}</Label>
          <div className="flex flex-wrap gap-2">
            {ACCENT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full border transition-transform",
                  color === c
                    ? "border-ink ring-2 ring-accent ring-offset-1 ring-offset-surface"
                    : "border-border hover:scale-105"
                )}
              >
                <span
                  className={cn(
                    "h-5 w-5 rounded-full",
                    ACCENT_COLOR_STYLES[c].dot
                  )}
                />
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label>{t.pages.projects.iconLabel}</Label>
          <div className="flex flex-wrap gap-1.5">
            {PROJECT_ICON_KEYS.map((key) => {
              const selected = icon === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={key}
                  aria-pressed={selected}
                  onClick={() => setIcon(key)}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg border transition-colors",
                    selected
                      ? "border-accent bg-accent-soft text-accent-soft-text"
                      : "border-border bg-surface-subtle text-ink-secondary hover:bg-surface-hover"
                  )}
                >
                  <ProjectIconView iconKey={key} className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        </div>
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
          {project ? t.common.save : t.common.create}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ProjectFormDialog({
  open,
  onOpenChange,
  project,
  onSubmit,
}: ProjectFormDialogProps) {
  const t = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {project
              ? t.pages.projects.editProject
              : t.pages.projects.newProject}
          </DialogTitle>
          <DialogDescription>{t.pages.projects.subtitle}</DialogDescription>
        </DialogHeader>

        {open ? (
          <ProjectFormBody
            key={project?.id ?? "new"}
            project={project}
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
