"use client";

import {
  CheckSquare,
  FileText,
  FolderKanban,
  Globe,
  Moon,
  Plus,
  Repeat,
  Search,
  Sun,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PRIMARY_NAV_ITEMS } from "@/components/navigation/nav-items";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLocale } from "@/lib/i18n/context";
import { updatePreferences } from "@/lib/storage/preferences";
import { notesRepository } from "@/lib/storage/repositories/notes";
import { projectsRepository } from "@/lib/storage/repositories/projects";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { cn } from "@/lib/utils/cn";
import { useUIStore } from "@/stores/ui-store";
import type { Note, Project, Task } from "@/types/domain";

interface CommandEntry {
  id: string;
  group: "actions" | "navigation" | "results";
  label: string;
  meta?: string;
  icon: typeof Plus;
  onSelect: () => void;
}

export function CommandPalette() {
  const router = useRouter();
  const { locale, dictionary: t, setLocale } = useLocale();
  const { resolvedTheme, setTheme } = useTheme();

  const open = useUIStore((state) => state.commandPaletteOpen);
  const setOpen = useUIStore((state) => state.setCommandPaletteOpen);
  const toggleOpen = useUIStore((state) => state.toggleCommandPalette);
  const openQuickCreate = useUIStore((state) => state.openQuickCreate);

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        toggleOpen();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleOpen]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    Promise.all([
      tasksRepository.getAll(),
      projectsRepository.getAll(),
      notesRepository.getAll(),
    ])
      .then(([tasksRes, projectsRes, notesRes]) => {
        if (cancelled) return;
        setTasks(tasksRes.ok ? tasksRes.data : []);
        setProjects(projectsRes.ok ? projectsRes.data : []);
        setNotes(notesRes.ok ? notesRes.data : []);
      })
      .catch(() => {
        if (cancelled) return;
        setTasks([]);
        setProjects([]);
        setNotes([]);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
      if (!nextOpen) {
        setQuery("");
        setActiveIndex(0);
      }
    },
    [setOpen]
  );

  const entries = useMemo<CommandEntry[]>(() => {
    const normalized = query.trim().toLowerCase();

    const actionItems: CommandEntry[] = [
      {
        id: "action-new-task",
        group: "actions",
        label: t.commandPalette.actionNewTask,
        icon: Plus,
        onSelect: () => {
          handleOpenChange(false);
          openQuickCreate("task");
        },
      },
      {
        id: "action-new-project",
        group: "actions",
        label: t.commandPalette.actionNewProject,
        icon: FolderKanban,
        onSelect: () => {
          handleOpenChange(false);
          openQuickCreate("project");
        },
      },
      {
        id: "action-new-habit",
        group: "actions",
        label: t.commandPalette.actionNewHabit,
        icon: Repeat,
        onSelect: () => {
          handleOpenChange(false);
          openQuickCreate("habit");
        },
      },
      {
        id: "action-new-note",
        group: "actions",
        label: t.commandPalette.actionNewNote,
        icon: FileText,
        onSelect: () => {
          handleOpenChange(false);
          openQuickCreate("note");
        },
      },
      {
        id: "action-theme",
        group: "actions",
        label: t.commandPalette.actionToggleTheme,
        icon: resolvedTheme === "dark" ? Sun : Moon,
        onSelect: () => {
          const next = resolvedTheme === "dark" ? "light" : "dark";
          setTheme(next);
          updatePreferences({ theme: next });
          handleOpenChange(false);
        },
      },
      {
        id: "action-locale",
        group: "actions",
        label: t.commandPalette.actionSwitchLocale,
        icon: Globe,
        onSelect: () => {
          setLocale(locale === "en" ? "fa" : "en");
          handleOpenChange(false);
        },
      },
    ];

    const navItems: CommandEntry[] = PRIMARY_NAV_ITEMS.map((item) => ({
      id: `nav-${item.id}`,
      group: "navigation",
      label: t.nav[item.id],
      icon: item.icon,
      onSelect: () => {
        handleOpenChange(false);
        router.push(item.href);
      },
    }));

    const resultItems: CommandEntry[] = [];
    if (normalized.length > 0) {
      for (const task of tasks) {
        if (
          task.title.toLowerCase().includes(normalized) ||
          task.description.toLowerCase().includes(normalized)
        ) {
          resultItems.push({
            id: `task-${task.id}`,
            group: "results",
            label: task.title,
            meta: t.nav.tasks,
            icon: CheckSquare,
            onSelect: () => {
              handleOpenChange(false);
              router.push("/tasks");
            },
          });
        }
      }

      for (const project of projects) {
        if (
          project.name.toLowerCase().includes(normalized) ||
          project.description.toLowerCase().includes(normalized)
        ) {
          resultItems.push({
            id: `project-${project.id}`,
            group: "results",
            label: project.name,
            meta: t.nav.projects,
            icon: FolderKanban,
            onSelect: () => {
              handleOpenChange(false);
              router.push(`/projects/${project.id}`);
            },
          });
        }
      }

      for (const note of notes) {
        const displayTitle = note.title.trim() || t.pages.notes.untitled;
        if (
          displayTitle.toLowerCase().includes(normalized) ||
          note.content.toLowerCase().includes(normalized)
        ) {
          resultItems.push({
            id: `note-${note.id}`,
            group: "results",
            label: displayTitle,
            meta: t.nav.notes,
            icon: FileText,
            onSelect: () => {
              handleOpenChange(false);
              router.push("/notes");
            },
          });
        }
      }
    }

    const filteredActionsAndNav = [...actionItems, ...navItems].filter(
      (entry) =>
        normalized.length === 0 ||
        entry.label.toLowerCase().includes(normalized)
    );

    return [...resultItems.slice(0, 8), ...filteredActionsAndNav];
  }, [
    query,
    tasks,
    projects,
    notes,
    t,
    locale,
    resolvedTheme,
    handleOpenChange,
    openQuickCreate,
    router,
    setLocale,
    setTheme,
  ]);

  const safeActiveIndex =
    entries.length === 0 ? 0 : Math.min(activeIndex, entries.length - 1);

  const groupedEntries = useMemo(() => {
    const groups: Array<{
      key: CommandEntry["group"];
      title: string;
      items: Array<{ entry: CommandEntry; flatIndex: number }>;
    }> = [];

    const order: Array<{ key: CommandEntry["group"]; title: string }> = [
      { key: "results", title: t.commandPalette.groupResults },
      { key: "actions", title: t.commandPalette.groupActions },
      { key: "navigation", title: t.commandPalette.groupNavigation },
    ];

    let cursor = 0;
    for (const groupDef of order) {
      const matching = entries.filter((e) => e.group === groupDef.key);
      if (matching.length > 0) {
        groups.push({
          key: groupDef.key,
          title: groupDef.title,
          items: matching.map((entry) => {
            const item = { entry, flatIndex: cursor };
            cursor += 1;
            return item;
          }),
        });
      }
    }

    return groups;
  }, [entries, t]);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        hideClose
        className="max-w-xl gap-0 overflow-hidden p-0"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          inputRef.current?.focus();
        }}
      >
        <DialogTitle className="sr-only">{t.commandPalette.title}</DialogTitle>
        <DialogDescription className="sr-only">
          {t.commandPalette.placeholder}
        </DialogDescription>

        <div className="flex items-center gap-3 border-b border-border/70 px-4 py-4">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft text-accent-soft-text">
            <Search className="h-4 w-4" aria-hidden="true" />
          </span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(event) => {
              if (entries.length === 0) return;
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((prev) => (prev + 1) % entries.length);
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex(
                  (prev) => (prev - 1 + entries.length) % entries.length
                );
              } else if (event.key === "Enter") {
                event.preventDefault();
                entries[safeActiveIndex]?.onSelect();
              }
            }}
            placeholder={t.commandPalette.placeholder}
            aria-label={t.commandPalette.placeholder}
            className="h-8 w-full bg-transparent text-[15px] font-medium text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <kbd
            dir="ltr"
            className="hidden shrink-0 rounded-md border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-muted sm:inline-block"
          >
            Esc
          </kbd>
        </div>

        <div
          role="listbox"
          aria-label={t.commandPalette.title}
          className="max-h-[22rem] overflow-y-auto p-2.5"
        >
          {entries.length === 0 ? (
            <p className="px-3 py-10 text-center text-[13px] text-ink-secondary">
              {t.commandPalette.empty}
            </p>
          ) : (
            <div className="space-y-4">
              {groupedEntries.map((group) => (
                <div key={group.key}>
                  <p className="eyebrow px-2.5 pb-1.5 text-[9.5px]">
                    {group.title}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map(({ entry, flatIndex }) => {
                      const Icon = entry.icon;
                      const isActive = flatIndex === safeActiveIndex;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setActiveIndex(flatIndex)}
                          onClick={entry.onSelect}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start text-[13.5px] font-semibold transition-[background-color,color,box-shadow] duration-150",
                            isActive
                              ? "bg-inverse text-inverse-ink shadow-card"
                              : "text-ink hover:bg-surface-subtle"
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon
                              className={cn(
                                "h-4 w-4 shrink-0",
                                isActive ? "text-inverse-accent" : "text-ink-muted"
                              )}
                              aria-hidden="true"
                            />
                            <span className="truncate">{entry.label}</span>
                          </span>
                          {entry.meta ? (
                            <span
                              className={cn(
                                "shrink-0 text-xs font-medium",
                                isActive ? "text-inverse-muted" : "text-ink-muted"
                              )}
                            >
                              {entry.meta}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border/70 bg-surface-subtle/60 px-4 py-2.5 text-[11px] text-ink-muted">
          <div className="flex items-center gap-3">
            <span>↑↓ {t.commandPalette.hintNavigate}</span>
            <span>↵ {t.commandPalette.hintSelect}</span>
          </div>
          <span>Esc {t.commandPalette.hintClose}</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
