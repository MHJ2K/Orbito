import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout/app-shell";
import { NotesShell } from "@/components/notes/notes-shell";
import { AppProviders } from "@/components/providers/app-providers";
import { enDictionary } from "@/lib/i18n/dictionaries/en";
import { faDictionary } from "@/lib/i18n/dictionaries/fa";
import { formatMessage } from "@/lib/i18n/formatters";
import { resetAllOrbitoData } from "@/lib/storage/backup";
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_STORAGE_KEY,
} from "@/lib/storage/preferences";
import { notesRepository } from "@/lib/storage/repositories/notes";
import { projectsRepository } from "@/lib/storage/repositories/projects";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";
import type { Note } from "@/types/domain";

vi.mock("next/navigation", () => ({
  usePathname: () => "/notes",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function renderNotes() {
  return render(
    <AppProviders>
      <AppShell>
        <NotesShell />
      </AppShell>
    </AppProviders>
  );
}

function openNoteActions(title: string) {
  const trigger = screen.getByRole("button", {
    name: formatMessage(enDictionary.pages.notes.moreActionsAria, { title }),
  });
  fireEvent.keyDown(trigger, { key: "Enter" });
  return trigger;
}

function hasToast(title: string): boolean {
  return useToastStore
    .getState()
    .toasts.some((toast) => toast.title === title);
}

function visibleNoteOpenButtons(): string[] {
  return screen
    .getAllByRole("button", { name: /^Open note: / })
    .map((button) => button.getAttribute("aria-label") ?? "");
}

describe("Phase 5 Notes integration", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
    useToastStore.getState().clearToasts();
    useUIStore.setState({
      commandPaletteOpen: false,
      quickCreateOpen: false,
      quickCreateTab: "task",
      mobileMoreOpen: false,
      dataVersion: 0,
    });
    await resetAllOrbitoData();
  });

  afterEach(() => {
    cleanup();
  });

  it("validates note creation, dedupes tags, pins/unpins, and edits through the dialog", async () => {
    const copy = enDictionary.pages.notes;

    renderNotes();

    expect(
      await screen.findByRole("heading", { name: copy.title })
    ).toBeInTheDocument();
    expect(screen.getByText(copy.emptyTitle)).toBeInTheDocument();

    fireEvent.click(
      screen.getAllByRole("button", { name: copy.createAction })[0]!
    );
    expect(
      await screen.findByRole("heading", { name: copy.newNote })
    ).toBeInTheDocument();

    // Saving with neither title nor content is rejected.
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.create }));
    expect(screen.getByRole("alert")).toHaveTextContent(copy.contentRequired);

    fireEvent.change(screen.getByLabelText(copy.titleLabel), {
      target: { value: "Sprint plan" },
    });
    fireEvent.change(screen.getByLabelText(copy.contentLabel), {
      target: { value: "Ship the notes page" },
    });
    fireEvent.change(screen.getByLabelText(copy.tagsLabel), {
      target: { value: "Roadmap, planning, roadmap" },
    });
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.create }));

    const openButton = await screen.findByRole("button", {
      name: formatMessage(copy.openNoteAria, { title: "Sprint plan" }),
    });
    expect(openButton).toBeInTheDocument();
    expect(screen.getByText("Ship the notes page")).toBeInTheDocument();
    expect(screen.getByText("Roadmap")).toBeInTheDocument();
    expect(screen.getByText("planning")).toBeInTheDocument();
    expect(screen.queryByText("roadmap")).not.toBeInTheDocument();

    let createdNote: Note | null = null;
    await waitFor(async () => {
      const stored = await notesRepository.getAll();
      expect(stored.ok).toBe(true);
      if (!stored.ok) return;
      expect(stored.data).toHaveLength(1);
      createdNote = stored.data[0] ?? null;
    });
    expect(createdNote).not.toBeNull();
    expect(createdNote).toMatchObject({
      title: "Sprint plan",
      content: "Ship the notes page",
      tags: ["Roadmap", "planning"],
      pinned: false,
      projectId: null,
    });
    expect(hasToast(copy.createdToast)).toBe(true);

    // Pin from the card quick action.
    fireEvent.click(
      screen.getByRole("button", {
        name: formatMessage(copy.pinToggleAria, { title: "Sprint plan" }),
      })
    );
    await waitFor(async () => {
      const stored = await notesRepository.getById(createdNote!.id);
      expect(stored.ok).toBe(true);
      if (stored.ok) expect(stored.data.pinned).toBe(true);
    });
    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: formatMessage(copy.pinToggleAria, { title: "Sprint plan" }),
        })
      ).toHaveAttribute("aria-pressed", "true");
    });
    expect(hasToast(copy.pinnedToast)).toBe(true);

    // Open the note, update its title and content, and save.
    fireEvent.click(openButton);
    expect(
      await screen.findByRole("heading", { name: copy.editNote })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(copy.titleLabel)).toHaveValue("Sprint plan");
    expect(screen.getByRole("switch", { name: copy.pinLabel })).toBeChecked();

    fireEvent.change(screen.getByLabelText(copy.titleLabel), {
      target: { value: "Updated sprint plan" },
    });
    fireEvent.change(screen.getByLabelText(copy.contentLabel), {
      target: { value: "Ship notes, habits, and insights" },
    });
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.save }));

    expect(
      await screen.findByRole("button", {
        name: formatMessage(copy.openNoteAria, {
          title: "Updated sprint plan",
        }),
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Ship notes, habits, and insights")
    ).toBeInTheDocument();
    await waitFor(async () => {
      const stored = await notesRepository.getById(createdNote!.id);
      expect(stored.ok).toBe(true);
      if (stored.ok) {
        expect(stored.data.title).toBe("Updated sprint plan");
        expect(stored.data.content).toBe("Ship notes, habits, and insights");
        expect(stored.data.pinned).toBe(true);
        expect(stored.data.tags).toEqual(["Roadmap", "planning"]);
        expect(stored.data.createdAt).toBe(createdNote!.createdAt);
      }
    });
    expect(hasToast(copy.updatedToast)).toBe(true);

    // Unpin from the quick action.
    fireEvent.click(
      screen.getByRole("button", {
        name: formatMessage(copy.pinToggleAria, {
          title: "Updated sprint plan",
        }),
      })
    );
    await waitFor(async () => {
      const stored = await notesRepository.getById(createdNote!.id);
      expect(stored.ok).toBe(true);
      if (stored.ok) expect(stored.data.pinned).toBe(false);
    });
    expect(hasToast(copy.unpinnedToast)).toBe(true);
  });

  it("sorts pinned notes first and filters by search, pinned-only, and project", async () => {
    const copy = enDictionary.pages.notes;

    const projectRes = await projectsRepository.create({
      name: "Orbito Launch",
      description: "Phase 5 work",
      color: "indigo",
      icon: "folder",
      status: "active",
      startDate: "2026-12-01",
      deadline: null,
    });
    expect(projectRes.ok).toBe(true);
    if (!projectRes.ok) return;

    const pinnedNote = await notesRepository.create({
      title: "Roadmap",
      content: "Orbito Launch milestones",
      pinned: true,
      tags: ["planning"],
      projectId: projectRes.data.id,
    });
    const recipeNote = await notesRepository.create({
      title: "Recipe",
      content: "Persian rice",
      pinned: false,
      tags: ["cooking"],
      projectId: null,
    });
    const untitledNote = await notesRepository.create({
      title: "",
      content: "Quick thought",
      pinned: false,
      tags: ["idea"],
      projectId: null,
    });
    expect(pinnedNote.ok && recipeNote.ok && untitledNote.ok).toBe(true);
    if (!pinnedNote.ok || !recipeNote.ok || !untitledNote.ok) return;

    renderNotes();

    expect(
      await screen.findByRole("button", {
        name: formatMessage(copy.openNoteAria, { title: "Roadmap" }),
      })
    ).toBeInTheDocument();

    // Pinned note is first even though it was created before the other notes.
    expect(visibleNoteOpenButtons()[0]).toBe(
      formatMessage(copy.openNoteAria, { title: "Roadmap" })
    );
    expect(
      screen.getByRole("button", {
        name: formatMessage(copy.openNoteAria, { title: "Recipe" }),
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: formatMessage(copy.openNoteAria, { title: copy.untitled }),
      })
    ).toBeInTheDocument();
    expect(screen.getByText("Orbito Launch")).toBeInTheDocument();
    expect(screen.getByText("planning")).toBeInTheDocument();
    expect(screen.getByText("cooking")).toBeInTheDocument();
    expect(screen.getByText("idea")).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(copy.searchPlaceholder);

    // Search matches content.
    fireEvent.change(searchInput, { target: { value: "rice" } });
    expect(visibleNoteOpenButtons()).toEqual([
      formatMessage(copy.openNoteAria, { title: "Recipe" }),
    ]);

    // Search also matches linked project names.
    fireEvent.change(searchInput, { target: { value: "orbito launch" } });
    expect(visibleNoteOpenButtons()).toEqual([
      formatMessage(copy.openNoteAria, { title: "Roadmap" }),
    ]);

    fireEvent.change(searchInput, { target: { value: "" } });

    // Pinned-only toggle narrows the list to pinned notes.
    const pinnedOnlyButton = screen.getByRole("button", {
      name: copy.pinnedOnly,
    });
    fireEvent.click(pinnedOnlyButton);
    expect(pinnedOnlyButton).toHaveAttribute("aria-pressed", "true");
    expect(visibleNoteOpenButtons()).toEqual([
      formatMessage(copy.openNoteAria, { title: "Roadmap" }),
    ]);

    // Project filter narrows results through the Radix select.
    const projectSelect = screen.getByRole("combobox", {
      name: copy.filterLabel,
    });
    fireEvent.click(projectSelect);
    const projectOption = await screen.findByRole("option", {
      name: "Orbito Launch",
    });
    fireEvent.click(projectOption);
    expect(visibleNoteOpenButtons()).toEqual([
      formatMessage(copy.openNoteAria, { title: "Roadmap" }),
    ]);

    // Select the other filter combination leading to the filtered empty state.
    fireEvent.change(searchInput, { target: { value: "no such note" } });
    expect(await screen.findByText(copy.filteredEmptyTitle)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: copy.clearFilters }));

    expect(visibleNoteOpenButtons()).toHaveLength(3);
    expect(searchInput).toHaveValue("");
    expect(
      screen.getByRole("button", { name: copy.pinnedOnly })
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("deletes notes after confirmation and restores the full snapshot through Undo", async () => {
    const copy = enDictionary.pages.notes;

    const meetingRes = await notesRepository.create({
      title: "Meeting notes",
      content: "Discuss Phase 5 UI",
      pinned: false,
      tags: ["work"],
      projectId: null,
    });
    const ideasRes = await notesRepository.create({
      title: "Ideas",
      content: "Local-first notes",
      pinned: true,
      tags: [],
      projectId: null,
    });
    expect(meetingRes.ok && ideasRes.ok).toBe(true);
    if (!meetingRes.ok || !ideasRes.ok) return;
    const meetingSnapshot = meetingRes.data;

    renderNotes();

    await screen.findByRole("button", {
      name: formatMessage(copy.openNoteAria, { title: "Meeting notes" }),
    });

    openNoteActions("Meeting notes");
    fireEvent.click(
      await screen.findByRole("menuitem", { name: copy.deleteAction })
    );

    expect(
      await screen.findByRole("heading", { name: copy.deleteConfirmTitle })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        formatMessage(copy.deleteConfirmDescription, {
          title: "Meeting notes",
        })
      )
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.delete }));

    await waitFor(async () => {
      const stored = await notesRepository.getById(meetingSnapshot.id);
      expect(stored.ok).toBe(false);
      const all = await notesRepository.getAll();
      expect(all.ok).toBe(true);
      if (all.ok) expect(all.data).toHaveLength(1);
    });
    expect(hasToast(copy.deletedToast)).toBe(true);
    await waitFor(() => {
      expect(
        screen.queryByRole("button", {
          name: formatMessage(copy.openNoteAria, { title: "Meeting notes" }),
        })
      ).not.toBeInTheDocument();
    });

    // Undo from the toast restores the original identifier and timestamps.
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.undo }));
    await waitFor(async () => {
      const restored = await notesRepository.getById(meetingSnapshot.id);
      expect(restored.ok).toBe(true);
      if (restored.ok) expect(restored.data).toEqual(meetingSnapshot);
    });
    expect(
      await screen.findByRole("button", {
        name: formatMessage(copy.openNoteAria, { title: "Meeting notes" }),
      })
    ).toBeInTheDocument();
    expect(hasToast(copy.restoredToast)).toBe(true);

    // Deleting from the editor can be cancelled without losing the note.
    fireEvent.click(
      screen.getByRole("button", {
        name: formatMessage(copy.openNoteAria, { title: "Ideas" }),
      })
    );
    expect(
      await screen.findByRole("heading", { name: copy.editNote })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: copy.deleteAction }));

    expect(
      await screen.findByRole("heading", { name: copy.deleteConfirmTitle })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.cancel }));
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: copy.deleteConfirmTitle })
      ).not.toBeInTheDocument();
    });
    const stillThere = await notesRepository.getById(ideasRes.data.id);
    expect(stillThere.ok).toBe(true);

    // Confirm the delete from the editor this time.
    fireEvent.click(
      screen.getByRole("button", {
        name: formatMessage(copy.openNoteAria, { title: "Ideas" }),
      })
    );
    await screen.findByRole("heading", { name: copy.editNote });
    fireEvent.click(screen.getByRole("button", { name: copy.deleteAction }));
    await screen.findByRole("heading", { name: copy.deleteConfirmTitle });
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.delete }));

    await waitFor(async () => {
      const removed = await notesRepository.getById(ideasRes.data.id);
      expect(removed.ok).toBe(false);
      const all = await notesRepository.getAll();
      expect(all.ok).toBe(true);
      if (all.ok) {
        expect(all.data).toHaveLength(1);
        expect(all.data[0]?.id).toBe(meetingSnapshot.id);
      }
    });
    await waitFor(() => {
      expect(
        screen.queryByRole("button", {
          name: formatMessage(copy.openNoteAria, { title: "Ideas" }),
        })
      ).not.toBeInTheDocument();
    });
  });

  it("renders the Notes page in Persian RTL with localized controls and toasts", async () => {
    const faCopy = faDictionary.pages.notes;

    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ ...DEFAULT_PREFERENCES, locale: "fa" })
    );

    const noteRes = await notesRepository.create({
      title: "ایده‌های پروژه",
      content: "یادداشت آزمایشی برای بررسی راست‌به‌چپ",
      pinned: false,
      tags: ["کاری"],
      projectId: null,
    });
    expect(noteRes.ok).toBe(true);
    if (!noteRes.ok) return;

    renderNotes();

    expect(
      await screen.findByRole("heading", { name: faCopy.title })
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("fa");
    expect(document.documentElement.dir).toBe("rtl");

    expect(
      screen.getByPlaceholderText(faCopy.searchPlaceholder)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: faCopy.filterLabel })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: faCopy.pinnedOnly })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: formatMessage(faCopy.openNoteAria, {
          title: "ایده‌های پروژه",
        }),
      })
    ).toBeInTheDocument();
    expect(screen.getByText("کاری")).toBeInTheDocument();
    expect(screen.getByText(new RegExp(faCopy.updatedLabel))).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: formatMessage(faCopy.pinToggleAria, {
          title: "ایده‌های پروژه",
        }),
      })
    );
    await waitFor(async () => {
      const stored = await notesRepository.getById(noteRes.data.id);
      expect(stored.ok).toBe(true);
      if (stored.ok) expect(stored.data.pinned).toBe(true);
    });
    expect(hasToast(faCopy.pinnedToast)).toBe(true);

    // Delete confirmation dialog is localized in Persian.
    const actionsTrigger = screen.getByRole("button", {
      name: formatMessage(faCopy.moreActionsAria, {
        title: "ایده‌های پروژه",
      }),
    });
    fireEvent.keyDown(actionsTrigger, { key: "Enter" });
    fireEvent.click(
      await screen.findByRole("menuitem", { name: faCopy.deleteAction })
    );
    expect(
      await screen.findByRole("heading", { name: faCopy.deleteConfirmTitle })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        formatMessage(faCopy.deleteConfirmDescription, {
          title: "ایده‌های پروژه",
        })
      )
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: faDictionary.common.cancel })
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", { name: faCopy.deleteConfirmTitle })
      ).not.toBeInTheDocument();
    });
    const stillPresent = await notesRepository.getById(noteRes.data.id);
    expect(stillPresent.ok).toBe(true);
  });
});
