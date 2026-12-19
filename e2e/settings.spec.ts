import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "playwright/test";
import {
  DEFAULT_DASHBOARD_LAYOUT,
  EN,
  expectDialogClosed,
  FA,
  hasToast,
  openWithPreferences,
  PREFERENCES_KEY,
  trackRuntimeErrors,
} from "./helpers";

function localTodayISO(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

async function createSimpleTask(page: Page, title: string): Promise<void> {
  await page.goto("/tasks");
  await page
    .getByRole("button", { name: EN.pages.tasks.createAction })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(EN.pages.tasks.titleLabel).fill(title);
  await dialog
    .getByRole("button", { name: EN.common.create, exact: true })
    .click();
  await expectDialogClosed(page);
  await expect(page.getByText(title)).toBeVisible();
}

function storedRecordsRow(page: Page) {
  return page
    .getByText(EN.storage.recordsLabel, { exact: true })
    .locator("..");
}

test.describe("Settings, localization, and data management", () => {
  test("switches to Persian RTL, persists after reload, and switches back", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const html = page.locator("html");

    await openWithPreferences(page, { locale: "en", theme: "light" });
    await page.goto("/settings");

    await page.getByRole("button", { name: EN.locale.persian }).click();
    await expect(html).toHaveAttribute("lang", "fa");
    await expect(html).toHaveAttribute("dir", "rtl");
    await expect(
      page.getByRole("heading", { level: 1, name: FA.pages.settings.title })
    ).toBeVisible();
    await expect(page.getByText(FA.locale.jalali)).toBeVisible();
    await expect(
      page.getByRole("button", { name: FA.pages.settings.exportAction })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: FA.pages.settings.importAction })
    ).toBeVisible();
    await expect(page.getByText(FA.storage.localOnlyNotice)).toBeVisible();

    // Localized import errors appear in Persian.
    await page
      .getByLabel(FA.pages.settings.importFileLabel)
      .setInputFiles({
        name: "broken.json",
        mimeType: "application/json",
        buffer: Buffer.from("{not json", "utf8"),
      });
    await expect(
      page.getByRole("main").getByRole("alert")
    ).toHaveText(FA.pages.settings.importInvalidJson);

    // The calendar switches to the Jalali display and Persian numerals.
    const sidebar = page.getByRole("complementary", {
      name: FA.nav.primaryNavigation,
    });
    await sidebar.getByRole("link", { name: FA.nav.calendar }).click();
    await expect(page).toHaveURL(/\/calendar$/);
    await expect(
      page.getByRole("heading", { level: 1, name: FA.pages.calendar.title })
    ).toBeVisible();
    const periodHeading = page.locator("#calendar-period-heading");
    await expect(periodHeading).toContainText(/[\u06F0-\u06F9]/);

    await page.reload();
    await expect(html).toHaveAttribute("lang", "fa");
    await expect(html).toHaveAttribute("dir", "rtl");
    await expect(
      page.getByRole("heading", { level: 1, name: FA.pages.calendar.title })
    ).toBeVisible();
    await expect(periodHeading).toContainText(/[\u06F0-\u06F9]/);

    // Switching back to English restores LTR immediately.
    await sidebar.getByRole("link", { name: FA.nav.settings }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByRole("button", { name: FA.locale.english }).click();
    await expect(html).toHaveAttribute("lang", "en");
    await expect(html).toHaveAttribute("dir", "ltr");
    await expect(
      page.getByRole("heading", { level: 1, name: EN.pages.settings.title })
    ).toBeVisible();

    await page.reload();
    await expect(html).toHaveAttribute("lang", "en");
    await expect(html).toHaveAttribute("dir", "ltr");
    const stored = await page.evaluate((key) => {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as { locale?: string }) : null;
    }, PREFERENCES_KEY);
    expect(stored?.locale).toBe("en");

    expect(errors).toEqual([]);
  });

  test("switches appearance themes and keeps the choice after reload", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const html = page.locator("html");

    await openWithPreferences(page, { locale: "en", theme: "light" });
    await page.goto("/settings");
    await expect(html).not.toHaveClass(/\bdark\b/);

    await page.getByRole("button", { name: EN.theme.dark }).click();
    await expect(html).toHaveClass(/\bdark\b/);
    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(
      page.getByRole("button", { name: EN.theme.dark })
    ).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: EN.theme.light }).click();
    await expect(html).not.toHaveClass(/\bdark\b/);
    await page.reload();
    await expect(html).not.toHaveClass(/\bdark\b/);

    // System mode follows the operating system color preference.
    await page.getByRole("button", { name: EN.theme.system }).click();
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html).toHaveClass(/\bdark\b/);
    await page.emulateMedia({ colorScheme: "light" });
    await expect(html).not.toHaveClass(/\bdark\b/);

    expect(errors).toEqual([]);
  });

  test("exports a complete backup, resets data with confirmation, and restores it", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const settingsCopy = EN.pages.settings;

    await openWithPreferences(page, { locale: "en", theme: "light" });
    await createSimpleTask(page, "Backup task");
    await page.goto("/settings");

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: settingsCopy.exportAction }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(
      `orbito-backup-${localTodayISO()}.json`
    );
    const downloadPath = await download.path();
    expect(downloadPath).not.toBeNull();
    const rawBackup = await readFile(downloadPath as string, "utf8");
    const backup = JSON.parse(rawBackup) as {
      app: string;
      schemaVersion: number;
      exportedAt: string;
      preferences: { locale: string; theme: string };
      data: Record<string, unknown[]>;
    };

    expect(backup.app).toBe("orbito");
    expect(backup.schemaVersion).toBe(2);
    expect(Number.isNaN(Date.parse(backup.exportedAt))).toBe(false);
    expect(backup.preferences).toMatchObject({ locale: "en", theme: "light" });
    expect(backup.data.tasks).toHaveLength(1);
    expect(backup.data.tasks?.[0]).toMatchObject({ title: "Backup task" });
    for (const collection of [
      "tasks",
      "projects",
      "taskStatuses",
      "habits",
      "habitCompletions",
      "calendarEvents",
      "notes",
      "tags",
    ]) {
      expect(Array.isArray(backup.data[collection])).toBe(true);
    }
    await expect(hasToast(page, settingsCopy.exportSuccessToast)).toBeVisible();

    // Canceling the reset confirmation keeps all data intact.
    await page.getByRole("button", { name: settingsCopy.resetAction }).click();
    let dialog = page.getByRole("dialog");
    await expect(
      dialog.getByText(settingsCopy.resetConfirmTitle)
    ).toBeVisible();
    await expect(
      dialog.getByText(settingsCopy.resetConfirmDescription)
    ).toBeVisible();
    await dialog.getByRole("button", { name: EN.common.cancel }).click();
    await expectDialogClosed(page);
    await page.goto("/tasks");
    await expect(page.getByText("Backup task")).toBeVisible();

    // Confirming the reset clears records and explains the outcome.
    await page.goto("/settings");
    await page.getByRole("button", { name: settingsCopy.resetAction }).click();
    dialog = page.getByRole("dialog");
    await dialog
      .getByRole("button", { name: settingsCopy.resetAction, exact: true })
      .click();
    await expectDialogClosed(page);
    await expect(hasToast(page, settingsCopy.dataResetToast)).toBeVisible();
    await expect(storedRecordsRow(page)).toContainText("0");
    await page.goto("/tasks");
    await expect(page.getByText(EN.pages.tasks.emptyTitle)).toBeVisible();

    // Importing the exported file previews its contents, then restores them.
    await page.goto("/settings");
    await page.getByLabel(settingsCopy.importFileLabel).setInputFiles({
      name: "orbito-backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(rawBackup, "utf8"),
    });

    const preview = page.getByRole("dialog");
    await expect(
      preview.getByRole("heading", { name: settingsCopy.importConfirmTitle })
    ).toBeVisible();
    await expect(
      preview.getByText(settingsCopy.importPreviewLabel)
    ).toBeVisible();
    await expect(
      preview
        .getByText(settingsCopy.importCounts.tasks, { exact: true })
        .locator("..")
    ).toContainText("1");
    await expect(
      preview
        .getByText(settingsCopy.importCounts.projects, { exact: true })
        .locator("..")
    ).toContainText("0");
    await expect(
      preview.getByText(settingsCopy.importConfirmWarning)
    ).toBeVisible();

    await preview
      .getByRole("button", { name: settingsCopy.importConfirmAction })
      .click();
    await expectDialogClosed(page);
    await expect(hasToast(page, settingsCopy.importSuccessToast)).toBeVisible();
    await expect(storedRecordsRow(page)).toContainText("1");

    await page.goto("/tasks");
    await expect(page.getByText("Backup task")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("rejects malformed and newer backups, and canceling a preview keeps data", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const settingsCopy = EN.pages.settings;
    const html = page.locator("html");

    await openWithPreferences(page, { locale: "en", theme: "light" });
    await createSimpleTask(page, "Original task");
    await page.goto("/settings");
    const input = page.getByLabel(settingsCopy.importFileLabel);

    await input.setInputFiles({
      name: "broken.json",
      mimeType: "application/json",
      buffer: Buffer.from("{not valid json", "utf8"),
    });
    await expect(
      page.getByRole("main").getByRole("alert")
    ).toHaveText(settingsCopy.importInvalidJson);
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await input.setInputFiles({
      name: "wrong-app.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({ app: "not-orbito", schemaVersion: 1 }),
        "utf8"
      ),
    });
    await expect(
      page.getByRole("main").getByRole("alert")
    ).toHaveText(settingsCopy.importInvalidBackup);

    const timestamp = "2026-12-18T09:30:00.000Z";
    const emptyData = {
      tasks: [],
      projects: [],
      habits: [],
      habitCompletions: [],
      calendarEvents: [],
      notes: [],
      tags: [],
    };
    const newerBackup = {
      app: "orbito",
      schemaVersion: 3,
      exportedAt: timestamp,
      preferences: {
        locale: "en",
        theme: "light",
        sidebarCollapsed: false,
        dashboardLayout: DEFAULT_DASHBOARD_LAYOUT,
      },
      data: emptyData,
    };
    await input.setInputFiles({
      name: "newer.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(newerBackup), "utf8"),
    });
    await expect(
      page.getByRole("main").getByRole("alert")
    ).toHaveText(settingsCopy.importTooNew);
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // A valid backup for a different dataset is previewed, then canceled.
    const replacementBackup = {
      ...newerBackup,
      schemaVersion: 1,
      preferences: {
        locale: "fa",
        theme: "dark",
        sidebarCollapsed: false,
        dashboardLayout: DEFAULT_DASHBOARD_LAYOUT,
      },
      data: {
        ...emptyData,
        tasks: [
          {
            id: "imported-task",
            title: "Imported task",
            description: "",
            status: "todo",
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
      },
    };
    await input.setInputFiles({
      name: "replacement.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(replacementBackup), "utf8"),
    });
    const preview = page.getByRole("dialog");
    await expect(
      preview.getByRole("heading", { name: settingsCopy.importConfirmTitle })
    ).toBeVisible();
    await expect(
      preview
        .getByText(settingsCopy.importCounts.tasks, { exact: true })
        .locator("..")
    ).toContainText("1");
    await preview.getByRole("button", { name: EN.common.cancel }).click();
    await expectDialogClosed(page);
    await expect(hasToast(page, settingsCopy.importSuccessToast)).toHaveCount(0);

    // Existing records and preferences are untouched.
    await expect(html).toHaveAttribute("lang", "en");
    await page.goto("/tasks");
    await expect(page.getByText("Original task")).toBeVisible();
    await expect(page.getByText("Imported task")).toHaveCount(0);

    expect(errors).toEqual([]);
  });
});
