import type { Note } from "@/types/domain";

export const MAX_NOTE_TAGS = 20;
export const MAX_NOTE_TAG_LENGTH = 50;

export interface NotesFilterState {
  search: string;
  projectId: string | "all";
  pinnedOnly: boolean;
}

export type NoteTagsParseResult =
  | { ok: true; tags: string[] }
  | { ok: false; reason: "too_many" | "too_long" };

/** Parses comma-separated tags (English comma or Persian comma) and removes duplicates. */
export function parseNoteTags(input: string): NoteTagsParseResult {
  const rawTags = input
    .split(/[,،]/)
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);

  const tags: string[] = [];
  const seen = new Set<string>();

  for (const tag of rawTags) {
    if (tag.length > MAX_NOTE_TAG_LENGTH) {
      return { ok: false, reason: "too_long" };
    }

    const key = tag.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }

  if (tags.length > MAX_NOTE_TAGS) {
    return { ok: false, reason: "too_many" };
  }

  return { ok: true, tags };
}

export function formatNoteTagsInput(tags: string[]): string {
  return tags.join(", ");
}

export function isNoteEmpty(note: Pick<Note, "title" | "content">): boolean {
  return note.title.trim().length === 0 && note.content.trim().length === 0;
}

export function getNoteDisplayTitle(
  note: Pick<Note, "title">,
  untitledLabel: string
): string {
  const trimmed = note.title.trim();
  return trimmed.length > 0 ? trimmed : untitledLabel;
}

/** Pinned notes come first, then most recently updated, then most recently created. */
export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const updatedDiff = b.updatedAt.localeCompare(a.updatedAt);
    if (updatedDiff !== 0) return updatedDiff;
    const createdDiff = b.createdAt.localeCompare(a.createdAt);
    if (createdDiff !== 0) return createdDiff;
    return a.title.localeCompare(b.title);
  });
}

export function hasActiveNoteFilters(filter: NotesFilterState): boolean {
  return (
    filter.search.trim().length > 0 ||
    filter.projectId !== "all" ||
    filter.pinnedOnly
  );
}

export function filterNotes(
  notes: Note[],
  filter: NotesFilterState,
  projectNames: ReadonlyMap<string, string>
): Note[] {
  const normalized = filter.search.trim().toLowerCase();

  return notes.filter((note) => {
    if (filter.pinnedOnly && !note.pinned) return false;
    if (filter.projectId !== "all" && note.projectId !== filter.projectId) {
      return false;
    }
    if (normalized.length === 0) return true;

    const projectName =
      note.projectId !== null ? (projectNames.get(note.projectId) ?? "") : "";

    return (
      note.title.toLowerCase().includes(normalized) ||
      note.content.toLowerCase().includes(normalized) ||
      note.tags.some((tag) => tag.toLowerCase().includes(normalized)) ||
      projectName.toLowerCase().includes(normalized)
    );
  });
}
