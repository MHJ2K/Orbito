import { expect, type Page } from "playwright/test";
import { enDictionary } from "../src/lib/i18n/dictionaries/en";
import { faDictionary } from "../src/lib/i18n/dictionaries/fa";

export const EN = enDictionary;
export const FA = faDictionary;

export const PREFERENCES_KEY = "orbito.preferences.v1";
export const THEME_KEY = "orbito.theme";

export const DEFAULT_DASHBOARD_LAYOUT = [
  { id: "today_progress", visible: true, order: 0 },
  { id: "today_tasks", visible: true, order: 1 },
  { id: "upcoming", visible: true, order: 2 },
  { id: "projects_overview", visible: true, order: 3 },
  { id: "habit_summary", visible: true, order: 4 },
  { id: "quick_actions", visible: true, order: 5 },
];

export interface PreferenceOptions {
  locale?: "en" | "fa";
  theme?: "light" | "dark" | "system";
}

/** Collects uncaught page errors and console errors for a test's lifetime. */
export function trackRuntimeErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => {
    errors.push(`pageerror: ${error.message}`);
  });
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(`console: ${message.text()}`);
    }
  });
  return errors;
}

/**
 * Seeds preferences in localStorage once, then reloads so the app boots with
 * them. Deliberately not an init script, so preference changes made through
 * the UI survive later reloads during the test.
 */
export async function openWithPreferences(
  page: Page,
  options: PreferenceOptions = {}
): Promise<void> {
  const { locale = "en", theme = "light" } = options;

  await page.goto("/");
  await page.evaluate(
    ({ locale, theme, prefsKey, themeKey, layout }) => {
      localStorage.setItem(
        prefsKey,
        JSON.stringify({
          locale,
          theme,
          sidebarCollapsed: false,
          dashboardLayout: layout,
        })
      );
      localStorage.setItem(themeKey, theme);
    },
    {
      locale,
      theme,
      prefsKey: PREFERENCES_KEY,
      themeKey: THEME_KEY,
      layout: DEFAULT_DASHBOARD_LAYOUT,
    }
  );
  await page.reload();

  const html = page.locator("html");
  await expect(html).toHaveAttribute("lang", locale);
  await expect(html).toHaveAttribute("dir", locale === "fa" ? "rtl" : "ltr");
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow, "page should not scroll horizontally").toBeLessThanOrEqual(1);
}

export async function expectDialogClosed(page: Page): Promise<void> {
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

export async function chooseSelectOption(
  scope: ReturnType<Page["getByRole"]>,
  label: string,
  optionName: string
): Promise<void> {
  await scope.getByLabel(label).click();
  await scope.page().getByRole("option", { name: optionName }).click();
}

export async function createTaskThroughDialog(
  page: Page,
  options: {
    title: string;
    description?: string;
    priorityLabel?: string;
    priorityOption?: string;
    projectOption?: string;
    tag?: string;
  }
): Promise<void> {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(EN.pages.tasks.titleLabel).fill(options.title);
  if (options.description) {
    await dialog
      .getByLabel(EN.pages.tasks.descriptionLabel)
      .fill(options.description);
  }
  if (options.priorityLabel && options.priorityOption) {
    await chooseSelectOption(
      dialog,
      options.priorityLabel,
      options.priorityOption
    );
  }
  if (options.projectOption) {
    await chooseSelectOption(
      dialog,
      EN.pages.tasks.projectLabel,
      options.projectOption
    );
  }
  if (options.tag) {
    await dialog.getByLabel(EN.pages.tasks.tagsLabel).fill(options.tag);
    await dialog
      .getByRole("button", { name: EN.pages.tasks.addTag, exact: true })
      .click();
  }
  await dialog
    .getByRole("button", { name: EN.common.create, exact: true })
    .click();
  await expectDialogClosed(page);
}

export function hasToast(page: Page, title: string) {
  return page.getByRole("status").filter({ hasText: title });
}
