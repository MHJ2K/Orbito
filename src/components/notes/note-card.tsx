"use client";

import {
  Edit3,
  FolderKanban,
  MoreHorizontal,
  Pin,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getNoteDisplayTitle } from "@/features/notes/note-logic";
import { formatLocalizedTimestamp } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/formatters";
import { cn } from "@/lib/utils/cn";
import type { Note } from "@/types/domain";

export interface NoteCardProps {
  note: Note;
  projectName: string | null;
  pinDisabled?: boolean;
  onOpen: (note: Note) => void;
  onPinToggle: (note: Note) => void;
  onDelete: (note: Note) => void;
}

export function NoteCard({
  note,
  projectName,
  pinDisabled = false,
  onOpen,
  onPinToggle,
  onDelete,
}: NoteCardProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.notes;
  const displayTitle = getNoteDisplayTitle(note, copy.untitled);
  const preview = note.content.trim();
  const isPinned = note.pinned;

  return (
    <article
      className={cn(
        "group relative flex min-h-[218px] flex-col overflow-hidden rounded-2xl border p-5 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5",
        isPinned
          ? "border-transparent bg-inverse text-inverse-ink shadow-lift hover:-translate-y-1 sm:col-span-2"
          : "border-border bg-surface shadow-card hover:border-border-strong hover:shadow-lift"
      )}
    >
      {isPinned ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-14 -top-16 h-52 w-52 rounded-full border border-inverse-line"
        >
          <span className="absolute inset-5 rounded-full border border-dashed border-inverse-line" />
          <span className="absolute start-3 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-inverse-accent" />
        </div>
      ) : null}

      <div className="relative flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpen(note)}
          aria-label={formatMessage(copy.openNoteAria, {
            title: displayTitle,
          })}
          className="min-w-0 flex-1 rounded-lg text-start"
        >
          <span
            className={cn(
              "block",
              isPinned
                ? "line-clamp-2 pe-4 font-display text-2xl font-semibold leading-tight tracking-[-0.03em] text-inverse-ink transition-colors hover:text-inverse-accent"
                : "line-clamp-2 font-display text-[17px] font-semibold leading-snug tracking-[-0.02em] text-ink transition-colors hover:text-accent",
              !note.title.trim() && "opacity-70"
            )}
            dir="auto"
          >
            {displayTitle}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            aria-label={formatMessage(copy.pinToggleAria, {
              title: displayTitle,
            })}
            aria-pressed={note.pinned}
            disabled={pinDisabled}
            onClick={() => onPinToggle(note)}
            className={cn(
              "h-8 w-8 rounded-lg",
              isPinned
                ? "text-inverse-accent hover:bg-inverse-accent-soft hover:text-inverse-accent"
                : "text-ink-muted hover:text-accent"
            )}
          >
            <Pin
              className={cn("h-4 w-4", note.pinned && "fill-current")}
              aria-hidden="true"
            />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={formatMessage(copy.moreActionsAria, {
                  title: displayTitle,
                })}
                className={cn(
                  "h-8 w-8 rounded-lg",
                  isPinned
                    ? "text-inverse-muted hover:bg-inverse-line hover:text-inverse-ink"
                    : "text-ink-muted"
                )}
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => onOpen(note)}>
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.common.edit}</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => onDelete(note)}
                className="text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.deleteAction}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="relative mt-3 flex-1 space-y-4">
        {preview ? (
          <p
            className={cn(
              "whitespace-pre-line",
              isPinned
                ? "line-clamp-3 max-w-2xl text-sm leading-relaxed text-inverse-muted"
                : "line-clamp-4 text-[13px] leading-relaxed text-ink-secondary"
            )}
            dir="auto"
          >
            {preview}
          </p>
        ) : (
          <p
            className={cn(
              "text-xs",
              isPinned ? "text-inverse-muted" : "text-ink-muted"
            )}
          >
            {copy.contentPreviewEmpty}
          </p>
        )}

        {note.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {note.tags.map((tag) =>
              isPinned ? (
                <span
                  key={tag}
                  className="max-w-full truncate rounded-full border border-inverse-line bg-inverse-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-inverse-ink"
                >
                  <span dir="auto">{tag}</span>
                </span>
              ) : (
                <Badge
                  key={tag}
                  variant="neutral"
                  className="max-w-full truncate"
                >
                  <span dir="auto">{tag}</span>
                </Badge>
              )
            )}
          </div>
        ) : null}
      </div>

      <div
        className={cn(
          "relative mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t pt-3.5 text-[11px]",
          isPinned
            ? "border-inverse-line text-inverse-muted"
            : "border-border/70 text-ink-muted"
        )}
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          {projectName ? (
            <>
              <FolderKanban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate font-medium" dir="auto">
                {projectName}
              </span>
            </>
          ) : null}
        </span>
        <span className="shrink-0" dir="auto">
          <span className="sr-only">{copy.updatedLabel}: </span>
          {formatLocalizedTimestamp(note.updatedAt, locale)}
        </span>
      </div>
    </article>
  );
}
