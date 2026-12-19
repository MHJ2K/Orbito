"use client";

import { Trash2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  formatNoteTagsInput,
  parseNoteTags,
} from "@/features/notes/note-logic";
import { useLocale } from "@/lib/i18n/context";
import type { Note, Project } from "@/types/domain";

export interface NoteFormValues {
  title: string;
  content: string;
  pinned: boolean;
  projectId: string | null;
  tags: string[];
}

export interface NoteFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  note: Note | null;
  projects: Project[];
  onSubmit: (values: NoteFormValues) => Promise<void>;
  onRequestDelete?: (note: Note) => void;
}

function NoteFormBody({
  note,
  projects,
  onCancel,
  onSubmit,
  onRequestDelete,
}: {
  note: Note | null;
  projects: Project[];
  onCancel: () => void;
  onSubmit: (values: NoteFormValues) => Promise<void>;
  onRequestDelete?: (note: Note) => void;
}) {
  const { dictionary: t } = useLocale();
  const copy = t.pages.notes;

  const [title, setTitle] = useState(note?.title ?? "");
  const [content, setContent] = useState(note?.content ?? "");
  const [projectId, setProjectId] = useState(() => {
    if (!note?.projectId) return "none";
    return projects.some((project) => project.id === note.projectId)
      ? note.projectId
      : "none";
  });
  const [tagsInput, setTagsInput] = useState(
    formatNoteTagsInput(note?.tags ?? [])
  );
  const [pinned, setPinned] = useState(note?.pinned ?? false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;

    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0 && content.trim().length === 0) {
      setErrorMsg(copy.contentRequired);
      return;
    }

    const parsedTags = parseNoteTags(tagsInput);
    if (!parsedTags.ok) {
      setErrorMsg(
        parsedTags.reason === "too_long" ? copy.tagTooLong : copy.tooManyTags
      );
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSubmit({
        title: trimmedTitle,
        content,
        pinned,
        projectId: projectId === "none" ? null : projectId,
        tags: parsedTags.tags,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="note-form-title">{copy.titleLabel}</Label>
        <Input
          id="note-form-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={copy.titlePlaceholder}
          maxLength={300}
          autoFocus
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="note-form-content">{copy.contentLabel}</Label>
        <Textarea
          id="note-form-content"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder={copy.contentPlaceholder}
          maxLength={100000}
          className="min-h-44"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="note-form-project">{copy.projectLabel}</Label>
        <Select value={projectId} onValueChange={setProjectId}>
          <SelectTrigger id="note-form-project">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{copy.filterAllProjects}</SelectItem>
            {projects.map((project) => (
              <SelectItem key={project.id} value={project.id}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="note-form-tags">{copy.tagsLabel}</Label>
        <Input
          id="note-form-tags"
          value={tagsInput}
          onChange={(event) => setTagsInput(event.target.value)}
          placeholder={copy.tagsPlaceholder}
          aria-describedby="note-form-tags-hint"
        />
        <p
          id="note-form-tags-hint"
          className="text-[11px] leading-relaxed text-ink-muted"
        >
          {copy.tagsHint}
        </p>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-surface-subtle/50 px-3.5 py-3">
        <Label
          htmlFor="note-form-pinned"
          className="cursor-pointer text-sm font-medium"
        >
          {copy.pinLabel}
        </Label>
        <Switch
          id="note-form-pinned"
          checked={pinned}
          onCheckedChange={setPinned}
        />
      </div>

      {errorMsg ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {errorMsg}
        </p>
      ) : null}

      <DialogFooter className={note ? "sm:justify-between" : undefined}>
        {note && onRequestDelete ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => onRequestDelete(note)}
            disabled={saving}
            className="text-danger hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.deleteAction}</span>
          </Button>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={saving}
          >
            {t.common.cancel}
          </Button>
          <Button type="submit" disabled={saving}>
            {note ? t.common.save : t.common.create}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}

export function NoteFormDialog({
  open,
  onOpenChange,
  note,
  projects,
  onSubmit,
  onRequestDelete,
}: NoteFormDialogProps) {
  const { dictionary: t } = useLocale();
  const copy = t.pages.notes;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{note ? copy.editNote : copy.newNote}</DialogTitle>
          <DialogDescription>
            {note ? copy.editDescription : copy.createDescription}
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <NoteFormBody
            key={note?.id ?? "new"}
            note={note}
            projects={projects}
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
            onRequestDelete={onRequestDelete}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
