"use client";

import { useEffect, useState, type FormEvent } from "react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { getTodayISODate } from "@/lib/dates/format";
import { useTranslation } from "@/lib/i18n/context";
import { habitsRepository } from "@/lib/storage/repositories/habits";
import { notesRepository } from "@/lib/storage/repositories/notes";
import { projectsRepository } from "@/lib/storage/repositories/projects";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore, type QuickCreateTab } from "@/stores/ui-store";
import type { Project, TaskPriority } from "@/types/domain";

export function QuickCreateDialog() {
  const t = useTranslation();
  const open = useUIStore((state) => state.quickCreateOpen);
  const tab = useUIStore((state) => state.quickCreateTab);
  const setOpen = useUIStore((state) => state.setQuickCreateOpen);
  const setTab = useUIStore((state) => state.setQuickCreateTab);
  const bumpDataVersion = useUIStore((state) => state.bumpDataVersion);
  const showToast = useToastStore((state) => state.showToast);

  const [projects, setProjects] = useState<Project[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [projectId, setProjectId] = useState<string>("none");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    projectsRepository
      .getAll()
      .then((res) => {
        if (!cancelled && res.ok) {
          setProjects(res.data.filter((p) => p.status !== "archived"));
        }
      })
      .catch(() => {
        if (!cancelled) setProjects([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setPriority("medium");
    setDueDate("");
    setProjectId("none");
    setErrorMsg(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      resetForm();
    }
  };

  const handleTabChange = (nextTab: string) => {
    setTab(nextTab as QuickCreateTab);
    setErrorMsg(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedTitle = title.trim();

    if (tab !== "note" && trimmedTitle.length === 0) {
      setErrorMsg(t.quickCreate.titleRequired);
      return;
    }
    if (
      tab === "note" &&
      trimmedTitle.length === 0 &&
      description.trim().length === 0
    ) {
      setErrorMsg(t.quickCreate.titleRequired);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    if (tab === "task") {
      const result = await tasksRepository.create({
        title: trimmedTitle,
        description: description.trim(),
        status: "todo",
        priority,
        dueDate: dueDate || null,
        scheduledTime: null,
        projectId: projectId === "none" ? null : projectId,
        tags: [],
        subtasks: [],
        recurrence: null,
      });

      setSubmitting(false);
      if (!result.ok) {
        setErrorMsg(t.storage.errorGeneric);
        return;
      }

      showToast({
        title: t.quickCreate.taskCreatedToast,
        variant: "success",
      });
      bumpDataVersion();
      handleOpenChange(false);
      return;
    }

    if (tab === "project") {
      const result = await projectsRepository.create({
        name: trimmedTitle,
        description: description.trim(),
        color: "indigo",
        icon: "folder",
        status: "active",
        startDate: getTodayISODate(),
        deadline: dueDate || null,
      });

      setSubmitting(false);
      if (!result.ok) {
        setErrorMsg(t.storage.errorGeneric);
        return;
      }

      showToast({
        title: t.quickCreate.projectCreatedToast,
        variant: "success",
      });
      bumpDataVersion();
      handleOpenChange(false);
      return;
    }

    if (tab === "habit") {
      const result = await habitsRepository.create({
        name: trimmedTitle,
        description: description.trim(),
        icon: "target",
        color: "indigo",
        frequency: { type: "daily" },
        archived: false,
      });

      setSubmitting(false);
      if (!result.ok) {
        setErrorMsg(t.storage.errorGeneric);
        return;
      }

      showToast({
        title: t.quickCreate.habitCreatedToast,
        variant: "success",
      });
      bumpDataVersion();
      handleOpenChange(false);
      return;
    }

    const result = await notesRepository.create({
      title: trimmedTitle,
      content: description,
      pinned: false,
      tags: [],
      projectId: projectId === "none" ? null : projectId,
    });

    setSubmitting(false);
    if (!result.ok) {
      setErrorMsg(t.storage.errorGeneric);
      return;
    }

    showToast({
      title: t.quickCreate.noteCreatedToast,
      variant: "success",
    });
    bumpDataVersion();
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t.quickCreate.title}</DialogTitle>
          <DialogDescription>{t.quickCreate.subtitle}</DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={handleTabChange}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="task">{t.quickCreate.tabTask}</TabsTrigger>
            <TabsTrigger value="project">{t.quickCreate.tabProject}</TabsTrigger>
            <TabsTrigger value="habit">{t.quickCreate.tabHabit}</TabsTrigger>
            <TabsTrigger value="note">{t.quickCreate.tabNote}</TabsTrigger>
          </TabsList>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <TabsContent value="task" className="mt-0 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="qc-task-title">
                  {t.quickCreate.taskTitleLabel}
                </Label>
                <Input
                  id="qc-task-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.quickCreate.taskTitlePlaceholder}
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="qc-task-priority">
                    {t.quickCreate.taskPriorityLabel}
                  </Label>
                  <Select
                    value={priority}
                    onValueChange={(v) => setPriority(v as TaskPriority)}
                  >
                    <SelectTrigger id="qc-task-priority">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">{t.taskPriority.low}</SelectItem>
                      <SelectItem value="medium">
                        {t.taskPriority.medium}
                      </SelectItem>
                      <SelectItem value="high">{t.taskPriority.high}</SelectItem>
                      <SelectItem value="urgent">
                        {t.taskPriority.urgent}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="qc-task-due">
                    {t.quickCreate.taskDueDateLabel}
                  </Label>
                  <DatePicker
                    id="qc-task-due"
                    value={dueDate}
                    onChange={setDueDate}
                  />
                </div>
              </div>

              {projects.length > 0 ? (
                <div className="space-y-1.5">
                  <Label htmlFor="qc-task-project">
                    {t.quickCreate.taskProjectLabel}
                  </Label>
                  <Select value={projectId} onValueChange={setProjectId}>
                    <SelectTrigger id="qc-task-project">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t.common.none}</SelectItem>
                      {projects.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
            </TabsContent>

            <TabsContent value="project" className="mt-0 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="qc-project-name">
                  {t.quickCreate.projectNameLabel}
                </Label>
                <Input
                  id="qc-project-name"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.quickCreate.projectNamePlaceholder}
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qc-project-desc">
                  {t.quickCreate.projectDescriptionLabel}
                </Label>
                <Textarea
                  id="qc-project-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t.quickCreate.projectDescriptionPlaceholder}
                />
              </div>
            </TabsContent>

            <TabsContent value="habit" className="mt-0 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="qc-habit-name">
                  {t.quickCreate.habitNameLabel}
                </Label>
                <Input
                  id="qc-habit-name"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.quickCreate.habitNamePlaceholder}
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qc-habit-desc">
                  {t.quickCreate.habitDescriptionLabel}
                </Label>
                <Textarea
                  id="qc-habit-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t.quickCreate.habitDescriptionPlaceholder}
                />
              </div>
            </TabsContent>

            <TabsContent value="note" className="mt-0 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="qc-note-title">
                  {t.quickCreate.noteTitleLabel}
                </Label>
                <Input
                  id="qc-note-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.quickCreate.noteTitlePlaceholder}
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qc-note-content">
                  {t.quickCreate.noteContentLabel}
                </Label>
                <Textarea
                  id="qc-note-content"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t.quickCreate.noteContentPlaceholder}
                />
              </div>
            </TabsContent>

            {errorMsg ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {errorMsg}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={submitting}
              >
                {t.common.cancel}
              </Button>
              <Button type="submit" disabled={submitting}>
                {t.common.create}
              </Button>
            </DialogFooter>
          </form>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
