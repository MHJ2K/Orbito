import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout/app-shell";
import { AppProviders } from "@/components/providers/app-providers";
import { SettingsShell } from "@/components/settings/settings-shell";
import { formatLocalizedTimestamp, getTodayISODate } from "@/lib/dates/format";
import { enDictionary } from "@/lib/i18n/dictionaries/en";
import { faDictionary } from "@/lib/i18n/dictionaries/fa";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import { createDefaultStatuses } from "@/features/tasks/task-status-logic";
import { resetAllOrbitoData } from "@/lib/storage/backup";
import type { StorageResult } from "@/lib/storage/errors";
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  PREFERENCES_STORAGE_KEY,
} from "@/lib/storage/preferences";
import { notesRepository } from "@/lib/storage/repositories/notes";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";
import type { OrbitoBackup } from "@/types/domain";

vi.mock("next/navigation", () => ({
  usePathname: () => "/settings",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

function renderSettings() {
  return render(
    <AppProviders>
      <AppShell>
        <SettingsShell />
      </AppShell>
    </AppProviders>
  );
}

function unwrap<T>(result: StorageResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.data;
}

function hasToast(title: string): boolean {
  return useToastStore
    .getState()
    .toasts.some((toast) => toast.title === title);
}

function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === "function") {
    return blob.text();
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === "string" ? reader.result : "");
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error("Could not read blob."));
    };
    reader.readAsText(blob);
  });
}

function uploadFile(
  content: string,
  name = "backup.json",
  sizeOverride?: number
): void {
  const file = new File([content], name, { type: "application/json" });
  if (sizeOverride !== undefined) {
    Object.defineProperty(file, "size", { value: sizeOverride });
  }

  const input = screen.getByLabelText(
    enDictionary.pages.settings.importFileLabel
  ) as HTMLInputElement;
  Object.defineProperty(input, "files", {
    value: [file],
    configurable: true,
  });
  fireEvent.change(input);
}

async function seedExistingWorkspace(): Promise<void> {
  unwrap(
    await tasksRepository.create({
      title: "Existing task",
      description: "",
      status: "todo",
      priority: "medium",
      dueDate: null,
      scheduledTime: null,
      projectId: null,
      tags: [],
      subtasks: [],
      recurrence: null,
    })
  );
  unwrap(
    await notesRepository.create({
      title: "Existing note",
      content: "Keep me",
      pinned: false,
      tags: [],
      projectId: null,
    })
  );
}

function makeBackup(overrides: Partial<OrbitoBackup> = {}): OrbitoBackup {
  const timestamp = "2026-12-18T09:30:00.000Z";
  return {
    app: "orbito",
    schemaVersion: 2,
    exportedAt: timestamp,
    preferences: {
      ...DEFAULT_PREFERENCES,
      locale: "fa",
      theme: "dark",
    },
    data: {
      tasks: [
        {
          id: "imported-task-1",
          title: "Imported task",
          description: "",
          status: "todo",
          order: 0,
          priority: "high",
          dueDate: null,
          scheduledTime: null,
          projectId: null,
          tags: [],
          subtasks: [],
          recurrence: null,
          completedAt: null,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      ],
      projects: [],
      taskStatuses: createDefaultStatuses(null, timestamp),
      habits: [],
      habitCompletions: [],
      calendarEvents: [],
      notes: [
        {
          id: "imported-note-1",
          title: "Imported note",
          content: "Restored from backup",
          pinned: false,
          tags: [],
          projectId: null,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      ],
      tags: [],
    },
    ...overrides,
  };
}

describe("Phase 6 Settings data management integration", () => {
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
    vi.restoreAllMocks();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it("exports a complete versioned backup file and confirms with a toast", async () => {
    const copy = enDictionary.pages.settings;
    await seedExistingWorkspace();

    let capturedBlob: Blob | null = null;
    const createObjectURL = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return "blob:orbito-export";
    });
    const revokeObjectURL = vi.fn();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;

    let clickedDownload = "";
    let clickedHref = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      function (this: HTMLAnchorElement) {
        clickedDownload = this.download;
        clickedHref = this.getAttribute("href") ?? "";
      }
    );

    renderSettings();

    await screen.findByRole("heading", { name: copy.title });
    fireEvent.click(screen.getByRole("button", { name: copy.exportAction }));

    await waitFor(() => {
      expect(hasToast(copy.exportSuccessToast)).toBe(true);
    });

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:orbito-export");
    expect(clickedHref).toBe("blob:orbito-export");
    expect(clickedDownload).toBe(`orbito-backup-${getTodayISODate()}.json`);

    if (!capturedBlob) throw new Error("Backup blob was not created.");
    const parsed = JSON.parse(await readBlobText(capturedBlob)) as OrbitoBackup;
    expect(parsed.app).toBe("orbito");
    expect(parsed.schemaVersion).toBe(2);
    expect(Number.isNaN(Date.parse(parsed.exportedAt))).toBe(false);
    expect(parsed.preferences).toEqual(loadPreferences());
    expect(parsed.data.tasks.map((task) => task.title)).toEqual([
      "Existing task",
    ]);
    expect(parsed.data.notes.map((note) => note.title)).toEqual([
      "Existing note",
    ]);
    expect(parsed.data.projects).toEqual([]);
    expect(parsed.data.habits).toEqual([]);
    expect(parsed.data.habitCompletions).toEqual([]);
    expect(parsed.data.calendarEvents).toEqual([]);
    expect(parsed.data.tags).toEqual([]);
  });

  it("rejects malformed, wrong-app, newer, and oversized import files without changing data", async () => {
    const copy = enDictionary.pages.settings;
    await seedExistingWorkspace();
    renderSettings();
    await screen.findByRole("heading", { name: copy.title });

    uploadFile("{not valid json");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      copy.importInvalidJson
    );

    uploadFile(JSON.stringify({ app: "not-orbito", schemaVersion: 1 }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        copy.importInvalidBackup
      );
    });

    uploadFile(JSON.stringify({ ...makeBackup(), schemaVersion: 99 }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(copy.importTooNew);
    });

    uploadFile(
      JSON.stringify(makeBackup()),
      "huge.json",
      50 * 1024 * 1024 + 1
    );
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(copy.importTooLarge);
    });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const tasks = unwrap(await tasksRepository.getAll());
    expect(tasks.map((task) => task.title)).toEqual(["Existing task"]);
    const notes = unwrap(await notesRepository.getAll());
    expect(notes.map((note) => note.title)).toEqual(["Existing note"]);
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
  });

  it("previews a valid backup, cancels safely, then replaces data and applies preferences on confirm", async () => {
    const copy = enDictionary.pages.settings;
    const backup = makeBackup();
    await seedExistingWorkspace();
    renderSettings();
    await screen.findByRole("heading", { name: copy.title });

    // First open the confirmation and cancel: nothing may change.
    uploadFile(JSON.stringify(backup));
    let dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(copy.importConfirmTitle)
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        formatMessage(copy.importConfirmDescription, {
          date: formatLocalizedTimestamp(backup.exportedAt, "en"),
        })
      )
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(copy.importConfirmWarning)
    ).toBeInTheDocument();
    expect(within(dialog).getByText(copy.importPreviewLabel)).toBeInTheDocument();

    // Preview lists the record counts from the backup.
    const tasksCount = within(dialog)
      .getByText(copy.importCounts.tasks)
      .closest("div");
    expect(tasksCount).toHaveTextContent("1");
    const notesCount = within(dialog)
      .getByText(copy.importCounts.notes)
      .closest("div");
    expect(notesCount).toHaveTextContent("1");
    const eventsCount = within(dialog)
      .getByText(copy.importCounts.events)
      .closest("div");
    expect(eventsCount).toHaveTextContent("0");

    // Existing records are untouched while the confirmation is open.
    expect(
      unwrap(await tasksRepository.getAll()).map((task) => task.title)
    ).toEqual(["Existing task"]);

    fireEvent.click(
      within(dialog).getByRole("button", { name: enDictionary.common.cancel })
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(
      unwrap(await tasksRepository.getAll()).map((task) => task.title)
    ).toEqual(["Existing task"]);
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
    expect(hasToast(copy.importSuccessToast)).toBe(false);

    // Select the same file again and confirm replacement.
    uploadFile(JSON.stringify(backup));
    dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: copy.importConfirmAction })
    );

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(hasToast(faDictionary.pages.settings.importSuccessToast)).toBe(
        true
      );
    });

    const tasks = unwrap(await tasksRepository.getAll());
    expect(tasks.map((task) => task.title)).toEqual(["Imported task"]);
    expect(tasks[0]?.id).toBe("imported-task-1");
    const notes = unwrap(await notesRepository.getAll());
    expect(notes.map((note) => note.title)).toEqual(["Imported note"]);

    const importedPreferences = loadPreferences();
    expect(importedPreferences.locale).toBe("fa");
    expect(importedPreferences.theme).toBe("dark");
    expect(importedPreferences.dashboardLayout).toEqual(
      DEFAULT_PREFERENCES.dashboardLayout
    );

    // The interface switches to the imported language and direction.
    expect(
      await screen.findByRole("heading", {
        name: faDictionary.pages.settings.title,
      })
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.lang).toBe("fa");
      expect(document.documentElement.dir).toBe("rtl");
    });
    expect(useUIStore.getState().dataVersion).toBe(1);

    // The local storage summary reflects the replaced dataset (1 task + 1 note).
    const recordsRow = screen.getByText(
      faDictionary.storage.recordsLabel
    ).parentElement;
    expect(recordsRow).toHaveTextContent(formatNumber(2, "fa"));
  });

  it("requires confirmation before resetting all local data and preferences", async () => {
    const copy = faDictionary.pages.settings;
    await seedExistingWorkspace();
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ ...DEFAULT_PREFERENCES, locale: "fa", theme: "dark" })
    );

    renderSettings();
    expect(
      await screen.findByRole("heading", { name: copy.title })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: copy.resetAction }));

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(copy.resetConfirmTitle)
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(copy.resetConfirmDescription)
    ).toBeInTheDocument();

    // Cancelling the dialog keeps data intact.
    fireEvent.click(
      within(dialog).getByRole("button", { name: faDictionary.common.cancel })
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(unwrap(await tasksRepository.getAll())).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: copy.resetAction }));
    const confirmDialog = await screen.findByRole("dialog");
    expect(
      unwrap(await tasksRepository.getAll()).map((task) => task.title)
    ).toEqual(["Existing task"]);

    fireEvent.click(
      within(confirmDialog).getByRole("button", { name: copy.resetAction })
    );

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(hasToast(enDictionary.pages.settings.dataResetToast)).toBe(true);
    });

    expect(unwrap(await tasksRepository.getAll())).toEqual([]);
    expect(unwrap(await notesRepository.getAll())).toEqual([]);
    expect(loadPreferences()).toEqual(DEFAULT_PREFERENCES);
    expect(
      JSON.parse(
        window.localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? "null"
      )
    ).toEqual(DEFAULT_PREFERENCES);

    // Default preferences (English, LTR) apply after reset.
    expect(
      await screen.findByRole("heading", {
        name: enDictionary.pages.settings.title,
      })
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.lang).toBe("en");
      expect(document.documentElement.dir).toBe("ltr");
    });
  });

  it("localizes settings data controls and import errors in Persian RTL", async () => {
    const copy = faDictionary.pages.settings;
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ ...DEFAULT_PREFERENCES, locale: "fa" })
    );

    renderSettings();
    expect(
      await screen.findByRole("heading", { name: copy.title })
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.lang).toBe("fa");
      expect(document.documentElement.dir).toBe("rtl");
    });

    expect(
      screen.getByRole("button", { name: copy.exportAction })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: copy.importAction })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: copy.resetAction })
    ).toBeInTheDocument();
    expect(screen.getByText(copy.importHint)).toBeInTheDocument();
    expect(screen.getByText(faDictionary.storage.localOnlyNotice)).toBeInTheDocument();

    const input = screen.getByLabelText(
      copy.importFileLabel
    ) as HTMLInputElement;
    const badFile = new File(["{}"], "bad.json", {
      type: "application/json",
    });
    Object.defineProperty(input, "files", {
      value: [badFile],
      configurable: true,
    });
    fireEvent.change(input);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      copy.importInvalidBackup
    );
  });
});
