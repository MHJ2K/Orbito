import { describe, expect, it } from "vitest";
import {
  filterNotes,
  formatNoteTagsInput,
  getNoteDisplayTitle,
  hasActiveNoteFilters,
  MAX_NOTE_TAGS,
  parseNoteTags,
  sortNotes,
  type NotesFilterState,
} from "@/features/notes/note-logic";
import type { Note } from "@/types/domain";

function makeNote(overrides: Partial<Note> & { id: string }): Note {
  return {
    title: "Note",
    content: "Body",
    pinned: false,
    tags: [],
    projectId: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("parseNoteTags", () => {
  it("splits English and Persian commas, trims, and removes duplicates", () => {
    expect(parseNoteTags(" research, meeting، Ideas , research ")).toEqual({
      ok: true,
      tags: ["research", "meeting", "Ideas"],
    });
    expect(parseNoteTags(" , ، ")).toEqual({ ok: true, tags: [] });
    expect(formatNoteTagsInput(["a", "b"])).toBe("a, b");
  });

  it("reports tags that are too long or too many", () => {
    expect(parseNoteTags("x".repeat(51))).toEqual({
      ok: false,
      reason: "too_long",
    });

    const manyTags = Array.from(
      { length: MAX_NOTE_TAGS + 1 },
      (_, index) => `tag-${index}`
    ).join(", ");
    expect(parseNoteTags(manyTags)).toEqual({
      ok: false,
      reason: "too_many",
    });
  });
});

describe("note display and sorting", () => {
  it("falls back to the untitled label only for whitespace titles", () => {
    expect(
      getNoteDisplayTitle(makeNote({ id: "n", title: "  Plan  " }), "Untitled")
    ).toBe("Plan");
    expect(
      getNoteDisplayTitle(makeNote({ id: "n", title: "   " }), "Untitled")
    ).toBe("Untitled");
  });

  it("sorts pinned notes first, then most recently updated", () => {
    const notes = [
      makeNote({
        id: "old",
        updatedAt: "2026-12-01T10:00:00.000Z",
      }),
      makeNote({
        id: "new",
        updatedAt: "2026-12-10T10:00:00.000Z",
      }),
      makeNote({
        id: "pinned-old",
        pinned: true,
        updatedAt: "2026-11-01T10:00:00.000Z",
      }),
      makeNote({
        id: "pinned-new",
        pinned: true,
        updatedAt: "2026-12-05T10:00:00.000Z",
      }),
    ];

    expect(sortNotes(notes).map((note) => note.id)).toEqual([
      "pinned-new",
      "pinned-old",
      "new",
      "old",
    ]);
  });
});

describe("filterNotes", () => {
  const projectNames = new Map([["p1", "Orbito Launch"]]);
  const notes = [
    makeNote({
      id: "a",
      title: "Sprint plan",
      content: "Ship the notes page",
      tags: ["Roadmap"],
      projectId: "p1",
      pinned: true,
    }),
    makeNote({
      id: "b",
      title: "Recipe",
      content: "Persian rice",
      tags: ["cooking"],
      projectId: null,
      pinned: false,
    }),
  ];

  const baseFilter: NotesFilterState = {
    search: "",
    projectId: "all",
    pinnedOnly: false,
  };

  it("filters by pinned state, project, and search across fields", () => {
    expect(
      filterNotes(notes, { ...baseFilter, pinnedOnly: true }, projectNames).map(
        (note) => note.id
      )
    ).toEqual(["a"]);

    expect(
      filterNotes(
        notes,
        { ...baseFilter, projectId: "p1" },
        projectNames
      ).map((note) => note.id)
    ).toEqual(["a"]);

    expect(
      filterNotes(
        notes,
        { ...baseFilter, search: "  ROADMAP " },
        projectNames
      ).map((note) => note.id)
    ).toEqual(["a"]);

    expect(
      filterNotes(
        notes,
        { ...baseFilter, search: "orbito launch" },
        projectNames
      ).map((note) => note.id)
    ).toEqual(["a"]);

    expect(
      filterNotes(
        notes,
        { ...baseFilter, search: "rice" },
        projectNames
      ).map((note) => note.id)
    ).toEqual(["b"]);

    expect(
      filterNotes(
        notes,
        { ...baseFilter, projectId: "p1", search: "rice" },
        projectNames
      )
    ).toEqual([]);
  });

  it("detects whether any filter is active", () => {
    expect(hasActiveNoteFilters(baseFilter)).toBe(false);
    expect(hasActiveNoteFilters({ ...baseFilter, search: "  " })).toBe(false);
    expect(hasActiveNoteFilters({ ...baseFilter, search: "x" })).toBe(true);
    expect(hasActiveNoteFilters({ ...baseFilter, projectId: "p1" })).toBe(true);
    expect(hasActiveNoteFilters({ ...baseFilter, pinnedOnly: true })).toBe(
      true
    );
  });
});
