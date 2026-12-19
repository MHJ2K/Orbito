"use client";

import {
  AlertTriangle,
  FileText,
  Pin,
  Plus,
  RotateCcw,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { NoteCard } from "@/components/notes/note-card";
import {
  NoteFormDialog,
  type NoteFormValues,
} from "@/components/notes/note-form-dialog";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { SearchInput } from "@/components/ui/search-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  filterNotes,
  getNoteDisplayTitle,
  hasActiveNoteFilters,
  sortNotes,
  type NotesFilterState,
} from "@/features/notes/note-logic";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/formatters";
import { notesRepository } from "@/lib/storage/repositories/notes";
import { projectsRepository } from "@/lib/storage/repositories/projects";
import { cn } from "@/lib/utils/cn";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";
import type { Note, Project } from "@/types/domain";

const DEFAULT_FILTERS: NotesFilterState = {
  search: "",
  projectId: "all",
  pinnedOnly: false,
};

export function NotesShell() {
  const { dictionary: t } = useLocale();
  const copy = t.pages.notes;
  const dataVersion = useUIStore((state) => state.dataVersion);
  const bumpDataVersion = useUIStore((state) => state.bumpDataVersion);
  const showToast = useToastStore((state) => state.showToast);

  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Note[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [filters, setFilters] = useState<NotesFilterState>(DEFAULT_FILTERS);

  const [formOpen, setFormOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pinPendingIds, setPinPendingIds] = useState<ReadonlySet<string>>(
    () => new Set()
  );

  useEffect(() => {
    let cancelled = false;

    Promise.all([notesRepository.getAll(), projectsRepository.getAll()])
      .then(([notesRes, projectsRes]) => {
        if (cancelled) return;

        if (!notesRes.ok) {
          setErrorMsg(t.storage.errorGeneric);
        } else {
          setNotes(notesRes.data);
          setProjects(projectsRes.ok ? projectsRes.data : []);
          setErrorMsg(null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setErrorMsg(t.storage.errorUnavailable);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [dataVersion, reloadToken, t.storage.errorGeneric, t.storage.errorUnavailable]);

  const projectNames = useMemo(
    () => new Map(projects.map((project) => [project.id, project.name])),
    [projects]
  );

  const projectOptions = useMemo(
    () =>
      [...projects].sort(
        (a, b) =>
          a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
      ),
    [projects]
  );

  const visibleNotes = useMemo(
    () => sortNotes(filterNotes(notes, filters, projectNames)),
    [notes, filters, projectNames]
  );

  const hasActiveFilters = hasActiveNoteFilters(filters);

  const handleRetry = () => {
    setLoading(true);
    setErrorMsg(null);
    setReloadToken((value) => value + 1);
  };

  const handleOpenCreate = () => {
    setEditingNote(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (note: Note) => {
    setEditingNote(note);
    setFormOpen(true);
  };

  const handleFormSubmit = async (values: NoteFormValues) => {
    if (editingNote) {
      const result = await notesRepository.update(editingNote.id, values);
      if (!result.ok) {
        showToast({ title: t.storage.errorGeneric, variant: "danger" });
        return;
      }
      showToast({ title: copy.updatedToast, variant: "success" });
    } else {
      const result = await notesRepository.create(values);
      if (!result.ok) {
        showToast({ title: t.storage.errorGeneric, variant: "danger" });
        return;
      }
      setFilters(DEFAULT_FILTERS);
      showToast({ title: copy.createdToast, variant: "success" });
    }

    setFormOpen(false);
    setEditingNote(null);
    bumpDataVersion();
  };

  const handlePinToggle = async (note: Note) => {
    if (pinPendingIds.has(note.id)) return;

    setPinPendingIds((previous) => {
      const next = new Set(previous);
      next.add(note.id);
      return next;
    });

    const result = await notesRepository.update(note.id, {
      pinned: !note.pinned,
    });

    setPinPendingIds((previous) => {
      if (!previous.has(note.id)) return previous;
      const next = new Set(previous);
      next.delete(note.id);
      return next;
    });

    if (!result.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }

    showToast({
      title: note.pinned ? copy.unpinnedToast : copy.pinnedToast,
      variant: "success",
    });
    bumpDataVersion();
  };

  const handleRequestDelete = (note: Note) => {
    setFormOpen(false);
    setEditingNote(null);
    setDeleteTarget(note);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const snapshot = deleteTarget;

    setDeleting(true);
    const result = await notesRepository.delete(snapshot.id);
    setDeleting(false);
    setDeleteTarget(null);

    if (!result.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }

    showToast({
      title: copy.deletedToast,
      variant: "success",
      action: {
        label: t.common.undo,
        onClick: () => {
          void notesRepository
            .restore(snapshot)
            .then((restored) => {
              if (!restored.ok) {
                showToast({
                  title: t.storage.errorGeneric,
                  variant: "danger",
                });
                return;
              }
              showToast({ title: copy.restoredToast, variant: "success" });
              bumpDataVersion();
            })
            .catch(() => {
              showToast({
                title: t.storage.errorUnavailable,
                variant: "danger",
              });
            });
        },
      },
    });
    bumpDataVersion();
  };

  const clearFilters = () => setFilters(DEFAULT_FILTERS);

  return (
    <div className="space-y-6">
      <PageHeader
        title={copy.title}
        description={copy.subtitle}
        actions={
          <Button onClick={handleOpenCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{copy.createAction}</span>
          </Button>
        }
      />

      {loading ? (
        <LoadingState label={t.common.loading} rows={3} />
      ) : errorMsg ? (
        <EmptyState
          icon={AlertTriangle}
          title={t.common.loadErrorTitle}
          description={errorMsg}
          action={
            <Button variant="outline" onClick={handleRetry}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.common.retry}</span>
            </Button>
          }
        />
      ) : notes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={copy.emptyTitle}
          description={copy.emptyDescription}
          action={
            <Button onClick={handleOpenCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{copy.createAction}</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-surface p-3 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <SearchInput
              value={filters.search}
              onChange={(value) =>
                setFilters((previous) => ({ ...previous, search: value }))
              }
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              className="w-full sm:max-w-sm"
            />

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select
                value={filters.projectId}
                onValueChange={(value) =>
                  setFilters((previous) => ({
                    ...previous,
                    projectId: value,
                  }))
                }
              >
                <SelectTrigger
                  aria-label={copy.filterLabel}
                  className="h-9 w-full rounded-xl border-border/70 bg-surface-subtle/50 text-xs font-semibold sm:w-52"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{copy.filterAllProjects}</SelectItem>
                  {projectOptions.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                aria-pressed={filters.pinnedOnly}
                onClick={() =>
                  setFilters((previous) => ({
                    ...previous,
                    pinnedOnly: !previous.pinnedOnly,
                  }))
                }
                className={cn(
                  "h-9 w-full rounded-xl border-border/70 bg-surface-subtle/50 text-xs font-semibold sm:w-auto",
                  filters.pinnedOnly &&
                    "border-accent/40 bg-accent-soft text-accent-soft-text hover:bg-accent-soft/80"
                )}
              >
                <Pin
                  className={cn(
                    "h-3.5 w-3.5",
                    filters.pinnedOnly && "fill-current"
                  )}
                  aria-hidden="true"
                />
                <span>{copy.pinnedOnly}</span>
              </Button>
            </div>
          </div>

          {visibleNotes.length === 0 ? (
            <EmptyState
              icon={FileText}
              title={copy.filteredEmptyTitle}
              description={copy.filteredEmptyDescription}
              action={
                hasActiveFilters ? (
                  <Button variant="outline" onClick={clearFilters}>
                    {copy.clearFilters}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid animate-rise gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleNotes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  projectName={
                    note.projectId
                      ? (projectNames.get(note.projectId) ?? null)
                      : null
                  }
                  pinDisabled={pinPendingIds.has(note.id)}
                  onOpen={handleOpenEdit}
                  onPinToggle={(target) => {
                    void handlePinToggle(target);
                  }}
                  onDelete={setDeleteTarget}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <NoteFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingNote(null);
        }}
        note={editingNote}
        projects={projectOptions}
        onSubmit={handleFormSubmit}
        onRequestDelete={handleRequestDelete}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={copy.deleteConfirmTitle}
        description={formatMessage(copy.deleteConfirmDescription, {
          title: deleteTarget
            ? getNoteDisplayTitle(deleteTarget, copy.untitled)
            : "",
        })}
        confirmLabel={t.common.delete}
        variant="danger"
        busy={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
