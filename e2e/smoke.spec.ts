import { expect, test, type Page } from "playwright/test";
import {
  EN,
  FA,
  expectNoHorizontalOverflow,
  openWithPreferences,
  trackRuntimeErrors,
} from "./helpers";

interface RouteCase {
  path: string;
  heading?: string;
  label: string;
}

function englishRoutes(): RouteCase[] {
  return [
    { path: "/", label: EN.nav.overview },
    { path: "/tasks", heading: EN.pages.tasks.title, label: EN.nav.tasks },
    {
      path: "/projects",
      heading: EN.pages.projects.title,
      label: EN.nav.projects,
    },
    {
      path: "/calendar",
      heading: EN.pages.calendar.title,
      label: EN.nav.calendar,
    },
    { path: "/habits", heading: EN.pages.habits.title, label: EN.nav.habits },
    { path: "/notes", heading: EN.pages.notes.title, label: EN.nav.notes },
    {
      path: "/insights",
      heading: EN.pages.insights.title,
      label: EN.nav.insights,
    },
    {
      path: "/settings",
      heading: EN.pages.settings.title,
      label: EN.nav.settings,
    },
  ];
}

function persianRoutes(): RouteCase[] {
  return [
    { path: "/", label: FA.nav.overview },
    { path: "/tasks", heading: FA.pages.tasks.title, label: FA.nav.tasks },
    {
      path: "/projects",
      heading: FA.pages.projects.title,
      label: FA.nav.projects,
    },
    {
      path: "/calendar",
      heading: FA.pages.calendar.title,
      label: FA.nav.calendar,
    },
    { path: "/habits", heading: FA.pages.habits.title, label: FA.nav.habits },
    { path: "/notes", heading: FA.pages.notes.title, label: FA.nav.notes },
    {
      path: "/insights",
      heading: FA.pages.insights.title,
      label: FA.nav.insights,
    },
    {
      path: "/settings",
      heading: FA.pages.settings.title,
      label: FA.nav.settings,
    },
  ];
}

async function visitRoute(page: Page, route: RouteCase): Promise<void> {
  await page.goto(route.path);
  if (route.heading) {
    await expect(
      page.getByRole("heading", { level: 1, name: route.heading })
    ).toBeVisible();
  } else {
    await expect(
      page.getByText(EN.pages.overview.widgetLabels.today_progress.title)
    ).toBeVisible();
  }
}

test.describe("Application shell smoke checks", () => {
  test("all English routes render on desktop without errors or overflow", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await openWithPreferences(page, { locale: "en", theme: "light" });

    for (const route of englishRoutes()) {
      await visitRoute(page, route);
      await expectNoHorizontalOverflow(page);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    }

    expect(errors).toEqual([]);
  });

  test("all English routes render on a mobile viewport with bottom navigation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = trackRuntimeErrors(page);
    await openWithPreferences(page, { locale: "en", theme: "light" });

    for (const route of englishRoutes()) {
      await visitRoute(page, route);
      await expectNoHorizontalOverflow(page);
      await expect(
        page.getByRole("navigation", { name: EN.nav.mobileNavigation })
      ).toBeVisible();
    }

    expect(errors).toEqual([]);
  });

  test("all Persian routes render in RTL with mirrored sidebar placement", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await openWithPreferences(page, { locale: "fa", theme: "light" });

    for (const route of persianRoutes()) {
      await page.goto(route.path);
      if (route.heading) {
        await expect(
          page.getByRole("heading", { level: 1, name: route.heading })
        ).toBeVisible();
      } else {
        await expect(
          page.getByText(FA.pages.overview.widgetLabels.today_progress.title)
        ).toBeVisible();
      }
      await expectNoHorizontalOverflow(page);
      await expect(page.locator("html")).toHaveAttribute("lang", "fa");
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    }

    // The desktop sidebar is anchored on the inline-start side, i.e. the right
    // edge in RTL layouts.
    const sidebar = page.getByRole("complementary", {
      name: FA.nav.primaryNavigation,
    });
    const box = await sidebar.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      expect(box.x).toBeGreaterThan(720);
    }

    expect(errors).toEqual([]);
  });

  test("all Persian routes render on a mobile viewport without overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = trackRuntimeErrors(page);
    await openWithPreferences(page, { locale: "fa", theme: "light" });

    for (const route of persianRoutes()) {
      await page.goto(route.path);
      if (route.heading) {
        await expect(
          page.getByRole("heading", { level: 1, name: route.heading })
        ).toBeVisible();
      }
      await expectNoHorizontalOverflow(page);
      await expect(page.locator("html")).toHaveAttribute("lang", "fa");
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    }

    expect(errors).toEqual([]);
  });

  test("sidebar navigation updates the route and active state", async ({
    page,
  }) => {
    await openWithPreferences(page, { locale: "en", theme: "light" });
    const sidebar = page.getByRole("complementary", {
      name: EN.nav.primaryNavigation,
    });

    await sidebar.getByRole("link", { name: EN.nav.projects }).click();
    await expect(page).toHaveURL(/\/projects$/);
    await expect(
      page.getByRole("heading", { level: 1, name: EN.pages.projects.title })
    ).toBeVisible();
    await expect(
      sidebar.getByRole("link", { name: EN.nav.projects })
    ).toHaveAttribute("aria-current", "page");

    await sidebar.getByRole("link", { name: EN.nav.notes }).click();
    await expect(page).toHaveURL(/\/notes$/);
    await expect(
      page.getByRole("heading", { level: 1, name: EN.pages.notes.title })
    ).toBeVisible();
  });

  test("mobile More sheet navigates to secondary sections", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // The mobile header search button's accessible name is the command label.
    await openWithPreferences(page, { locale: "en", theme: "light" });
    const mobileNav = page.getByRole("navigation", {
      name: EN.nav.mobileNavigation,
    });

    await mobileNav.getByRole("link", { name: EN.nav.calendar }).click();
    await expect(page).toHaveURL(/\/calendar$/);

    await mobileNav
      .getByRole("button", { name: EN.nav.more, exact: true })
      .click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await sheet.getByRole("link", { name: EN.nav.insights }).click();

    await expect(page).toHaveURL(/\/insights$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 1, name: EN.pages.insights.title })
    ).toBeVisible();
  });

  test("dialogs close with Escape and restore focus to the trigger", async ({
    page,
  }) => {
    await openWithPreferences(page, { locale: "en", theme: "light" });
    await page.goto("/tasks");

    const trigger = page
      .getByRole("button", { name: EN.pages.tasks.createAction })
      .first();
    await trigger.focus();
    await page.keyboard.press("Enter");

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: EN.pages.tasks.newTask })
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();

    // Command palette opens from anywhere with Ctrl+K and closes with Escape.
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog")).toContainText(
      EN.commandPalette.title
    );
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("keyboard focus is visibly indicated on interactive controls", async ({
    page,
  }) => {
    await openWithPreferences(page, { locale: "en", theme: "light" });
    await page.goto("/tasks");

    await page.locator("body").click({ position: { x: 5, y: 5 } });
    for (let index = 0; index < 8; index += 1) {
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => {
        const element = document.activeElement;
        if (!(element instanceof HTMLElement) || element === document.body) {
          return null;
        }
        const style = window.getComputedStyle(element);
        return {
          tag: element.tagName,
          outlineStyle: style.outlineStyle,
          outlineWidth: parseFloat(style.outlineWidth),
        };
      });
      if (focused) {
        expect(focused.outlineStyle).not.toBe("none");
        expect(focused.outlineWidth).toBeGreaterThanOrEqual(2);
      }
    }
  });
});
