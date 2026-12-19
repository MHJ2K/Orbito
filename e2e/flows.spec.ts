import { expect, test } from "playwright/test";
import { formatMessage } from "../src/lib/i18n/formatters";
import {
  chooseSelectOption,
  EN,
  expectDialogClosed,
  hasToast,
  openWithPreferences,
  trackRuntimeErrors,
} from "./helpers";

test.describe("Core workspace flows", () => {
  test.beforeEach(async ({ page }) => {
    await openWithPreferences(page, { locale: "en", theme: "light" });
  });

  test("creates, persists, completes, edits, deletes, and restores a task", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const copy = EN.pages.tasks;

    await page.goto("/tasks");
    await expect(page.getByText(copy.emptyTitle)).toBeVisible();

    await page
      .getByRole("button", { name: copy.createAction })
      .first()
      .click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: copy.newTask })
    ).toBeVisible();

    // Validation explains the problem and keeps the dialog open.
    await dialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();
    await expect(dialog.getByRole("alert")).toHaveText(
      EN.quickCreate.titleRequired
    );

    await dialog.getByLabel(copy.titleLabel).fill("Prepare quarterly report");
    await dialog
      .getByLabel(copy.descriptionLabel)
      .fill("Summarize Q4 highlights");
    await chooseSelectOption(
      dialog,
      copy.priorityLabel,
      EN.taskPriority.high
    );
    await dialog.getByLabel(copy.tagsLabel).fill("work");
    await dialog
      .getByRole("button", { name: copy.addTag, exact: true })
      .click();
    await dialog.getByLabel(copy.subtasksLabel).fill("Draft outline");
    await dialog
      .getByRole("button", { name: copy.addSubtask, exact: true })
      .click();
    await dialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();

    await expectDialogClosed(page);
    await expect(hasToast(page, copy.createdToast)).toBeVisible();
    await expect(page.getByText("Prepare quarterly report")).toBeVisible();
    await expect(page.getByText("0/1 subtasks")).toBeVisible();
    await expect(
      page.getByText(EN.taskPriority.high, { exact: true })
    ).toBeVisible();

    // Refreshing keeps the persisted task and its details.
    await page.reload();
    await expect(page.getByText("Prepare quarterly report")).toBeVisible();
    await expect(page.getByText("Summarize Q4 highlights")).toBeVisible();

    // Complete the task and confirm the state survives a reload.
    await page
      .getByRole("checkbox", { name: copy.markComplete })
      .click();
    await expect(hasToast(page, copy.completedToast)).toBeVisible();
    await expect(
      page.getByRole("checkbox", { name: copy.reopenTask })
    ).toBeChecked();

    await page.reload();
    await expect(
      page.getByRole("checkbox", { name: copy.reopenTask })
    ).toBeChecked();

    // Edit the title from the row actions menu.
    await page
      .getByRole("button", {
        name: `${EN.common.actions}: Prepare quarterly report`,
      })
      .click();
    await page.getByRole("menuitem", { name: EN.common.edit }).click();
    await expect(
      page.getByRole("heading", { name: copy.editTask })
    ).toBeVisible();
    const editDialog = page.getByRole("dialog");
    await editDialog
      .getByLabel(copy.titleLabel)
      .fill("Finalize quarterly report");
    await editDialog
      .getByRole("button", { name: EN.common.save, exact: true })
      .click();
    await expectDialogClosed(page);
    await expect(hasToast(page, copy.updatedToast)).toBeVisible();
    await expect(page.getByText("Finalize quarterly report")).toBeVisible();

    // Delete with confirmation, then restore through the Undo toast action.
    await page
      .getByRole("button", {
        name: `${EN.common.actions}: Finalize quarterly report`,
      })
      .click();
    await page
      .getByRole("menuitem", { name: EN.common.delete, exact: true })
      .click();
    const confirmDialog = page.getByRole("dialog");
    await expect(
      confirmDialog.getByText(copy.deleteConfirmTitle)
    ).toBeVisible();
    await confirmDialog
      .getByRole("button", { name: EN.common.delete, exact: true })
      .click();
    await expectDialogClosed(page);
    await expect(hasToast(page, copy.deletedToast)).toBeVisible();
    await expect(page.getByText("Finalize quarterly report")).toHaveCount(0);

    await page
      .getByRole("status")
      .getByRole("button", { name: EN.common.undo })
      .click();
    await expect(hasToast(page, copy.restoredToast)).toBeVisible();
    await expect(page.getByText("Finalize quarterly report")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("creates a project, adds a task, and shows real progress", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const copy = EN.pages.projects;

    await page.goto("/projects");
    await expect(page.getByText(copy.emptyTitle)).toBeVisible();

    await page
      .getByRole("button", { name: copy.createAction })
      .first()
      .click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: copy.newProject })
    ).toBeVisible();
    await dialog.getByLabel(copy.nameLabel).fill("Website redesign");
    await dialog
      .getByLabel(copy.descriptionLabel)
      .fill("Refresh the marketing site.");
    await dialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();
    await expectDialogClosed(page);
    await expect(hasToast(page, copy.createdToast)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Website redesign" })
    ).toBeVisible();
    await expect(page.getByText("0/0 Completed")).toBeVisible();

    await page.getByRole("link", { name: copy.openProject }).click();
    await expect(page).toHaveURL(/\/projects\/[^/]+$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Website redesign" })
    ).toBeVisible();

    // Tasks and workflows live on the project's dedicated board page.
    await page
      .getByRole("link", { name: EN.pages.tasks.viewBoard, exact: true })
      .click();
    await expect(page).toHaveURL(/\/projects\/[^/]+\/board$/);
    await expect(page.getByRole("region", { name: "To do" })).toBeVisible();

    await page
      .getByRole("button", { name: copy.addTaskInProject })
      .first()
      .click();
    const taskDialog = page.getByRole("dialog");
    await expect(
      taskDialog.getByRole("heading", { name: EN.pages.tasks.newTask })
    ).toBeVisible();
    await taskDialog
      .getByLabel(EN.pages.tasks.titleLabel)
      .fill("Write homepage copy");
    await taskDialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();
    await expectDialogClosed(page);
    await expect(hasToast(page, EN.pages.tasks.createdToast)).toBeVisible();
    await expect(page.getByText("Write homepage copy")).toBeVisible();
    await expect(page.getByText("0/1 Completed")).toBeVisible();

    await page
      .getByRole("checkbox", { name: EN.pages.tasks.markComplete })
      .click();
    await expect(
      page.getByRole("checkbox", { name: EN.pages.tasks.reopenTask })
    ).toBeChecked();
    await expect(page.getByText("1/1 Completed")).toBeVisible();
    await expect(page.getByText("100%").first()).toBeVisible();

    await page.reload();
    await expect(page.getByText("Write homepage copy")).toBeVisible();
    await expect(page.getByText("1/1 Completed")).toBeVisible();
    await expect(page.getByText("100%").first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("builds a project board with custom columns, inline cards, and drag moves", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const projectCopy = EN.pages.projects;
    const tasksCopy = EN.pages.tasks;
    const boardCopy = tasksCopy.board;
    const statusCopy = tasksCopy.statusDialog;

    await page.goto("/projects");
    await page
      .getByRole("button", { name: projectCopy.createAction })
      .first()
      .click();
    const createDialog = page.getByRole("dialog");
    await createDialog.getByLabel(projectCopy.nameLabel).fill("Editorial board");
    await createDialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();
    await expectDialogClosed(page);
    await page.getByRole("link", { name: projectCopy.openProject }).click();
    await expect(page).toHaveURL(/\/projects\/[^/]+$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Editorial board" })
    ).toBeVisible();
    // The board is a separate page from the project overview.
    await expect(page.getByRole("region", { name: "To do" })).toHaveCount(0);
    await page
      .getByRole("link", { name: EN.pages.tasks.viewBoard, exact: true })
      .click();
    await expect(page).toHaveURL(/\/projects\/[^/]+\/board$/);

    const todo = page.getByRole("region", { name: "To do" });
    await expect(todo).toBeVisible();

    // Inline quick add creates a card in the column's status.
    const quickAddLabel = formatMessage(boardCopy.quickAddAria, {
      status: "To do",
    });
    await todo.getByRole("button", { name: quickAddLabel }).click();
    const quickInput = todo.getByLabel(quickAddLabel);
    await quickInput.fill("Write launch post");
    await quickInput.press("Enter");
    await expect(todo.getByText("Write launch post")).toBeVisible();

    // Add a custom column and confirm feedback.
    await page.getByRole("button", { name: boardCopy.newStatus }).click();
    const columnDialog = page.getByRole("dialog");
    await expect(
      columnDialog.getByRole("heading", { name: statusCopy.newTitle })
    ).toBeVisible();
    await columnDialog.getByLabel(statusCopy.nameLabel).fill("Review");
    await columnDialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();
    await expectDialogClosed(page);
    await expect(hasToast(page, statusCopy.createdToast)).toBeVisible();
    const review = page.getByRole("region", { name: "Review" });
    await expect(review).toBeVisible();

    // Drag the card from To do into the custom Review column.
    await page.evaluate(() => {
      const board = document.querySelector("main .snap-x");
      if (board instanceof HTMLElement) board.scrollLeft = 0;
      document
        .querySelector("#project-tasks-heading")
        ?.scrollIntoView({ block: "start" });
      window.scrollBy(0, -90);
    });
    // The whole card is draggable: grab it by its body, not a tiny handle.
    const card = page.getByRole("group", {
      name: formatMessage(boardCopy.dragCardAria, {
        title: "Write launch post",
      }),
    });
    const from = await card.boundingBox();
    const to = await review.boundingBox();
    if (!from || !to) throw new Error("Board drag targets were not visible.");
    await page.mouse.move(from.x + from.width / 2, from.y + 8);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width / 2 + 12, from.y + 14, {
      steps: 4,
    });
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
      steps: 20,
    });
    await page.waitForTimeout(150);
    await page.mouse.up();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(review.getByText("Write launch post")).toBeVisible();

    // Moving the card into Done marks it complete for project progress.
    await page
      .getByRole("button", { name: `${EN.common.actions}: Write launch post` })
      .click();
    await page
      .getByRole("menuitem", { name: `${tasksCopy.moveToStatus}: Done` })
      .click();
    await expect(page.getByText("1/1 Completed")).toBeVisible();
    await expect(hasToast(page, tasksCopy.completedToast)).toBeVisible();

    // Custom columns, card placement, and completion survive a reload.
    await page.reload();
    await expect(page.getByRole("region", { name: "Review" })).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Done" }).getByText("Write launch post")
    ).toBeVisible();
    await expect(page.getByText("1/1 Completed")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("uses custom Gregorian/12h pickers in English and Jalali/24h pickers in Persian", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);

    // English: Gregorian calendar + 12-hour AM/PM time picker on Tasks and Calendar.
    await page.goto("/tasks");
    await page
      .getByRole("button", { name: EN.pages.tasks.createAction })
      .first()
      .click();
    const taskDialog = page.getByRole("dialog");
    await taskDialog
      .getByLabel(EN.pages.tasks.titleLabel)
      .fill("Picker task");
    await taskDialog.getByLabel(EN.pages.tasks.dueDateLabel).click();
    await expect(
      page.getByRole("button", { name: EN.dateTimePicker.chooseMonthYear })
    ).toBeVisible();
    await page
      .getByRole("button", { name: EN.common.today, exact: true })
      .click();

    await taskDialog
      .getByLabel(
        `${EN.pages.tasks.scheduledTimeLabel} (${EN.common.optional})`
      )
      .click();
    await expect(
      page.getByRole("button", { name: EN.dateTimePicker.am })
    ).toBeVisible();
    await page.getByRole("button", { name: EN.dateTimePicker.pm }).click();
    const enHours = page.getByRole("listbox", {
      name: EN.dateTimePicker.hourLabel,
    });
    await enHours.getByRole("option", { name: "3", exact: true }).click();
    const enMinutes = page.getByRole("listbox", {
      name: EN.dateTimePicker.minuteLabel,
    });
    await enMinutes.getByRole("option", { name: "15", exact: true }).click();
    await page
      .getByRole("button", { name: EN.dateTimePicker.done, exact: true })
      .click();

    await expect(
      taskDialog.getByLabel(
        `${EN.pages.tasks.scheduledTimeLabel} (${EN.common.optional})`
      )
    ).toHaveText("3:15 PM");
    await taskDialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();
    await expectDialogClosed(page);
    await expect(page.getByText("Picker task")).toBeVisible();
    await expect(page.getByText(/3:15 PM/)).toBeVisible();

    // Persian: Jalali calendar + 24-hour time picker on Calendar event dialog.
    await openWithPreferences(page, { locale: "fa", theme: "light" });
    await page.goto("/calendar");
    await page.getByRole("button", { name: "رویداد جدید" }).click();
    const eventDialog = page.getByRole("dialog");
    await eventDialog.getByLabel("عنوان").fill("جلسه آزمایشی");

    await eventDialog.getByLabel("تاریخ شروع").click();
    await expect(
      page.getByRole("button", { name: "انتخاب ماه و سال" })
    ).toContainText(/۱۴۰[۰-۹]/);
    await page.getByRole("button", { name: "امروز", exact: true }).click();

    await eventDialog.getByLabel("ساعت شروع").click();
    await expect(page.getByRole("button", { name: "ق.ظ" })).toHaveCount(0);
    const faHours = page.getByRole("listbox", { name: "ساعت" });
    await faHours.getByRole("option", { name: "۱۸", exact: true }).click();
    const faMinutes = page.getByRole("listbox", { name: "دقیقه" });
    await faMinutes.getByRole("option", { name: "۴۵", exact: true }).click();
    await page.getByRole("button", { name: "تایید", exact: true }).click();
    await expect(eventDialog.getByLabel("ساعت شروع")).toHaveText("۱۸:۴۵");

    await eventDialog.getByLabel("ساعت پایان").click();
    const faEndHours = page.getByRole("listbox", { name: "ساعت" });
    await faEndHours.getByRole("option", { name: "۲۰", exact: true }).click();
    await page.getByRole("button", { name: "تایید", exact: true }).click();

    await eventDialog
      .getByRole("button", { name: "ایجاد", exact: true })
      .click();
    await expectDialogClosed(page);
    await expect(page.getByText("جلسه آزمایشی")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("navigates calendar periods and views, and persists a new event", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const copy = EN.pages.calendar;

    await page.goto("/calendar");
    await expect(
      page.getByRole("heading", { level: 1, name: copy.title })
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: copy.monthRegionLabel })
    ).toBeVisible();

    const periodHeading = page.locator("#calendar-period-heading");
    const initialPeriod = (await periodHeading.textContent()) ?? "";
    expect(initialPeriod.length).toBeGreaterThan(0);

    await page.getByRole("button", { name: copy.nextPeriod }).click();
    await expect(periodHeading).not.toHaveText(initialPeriod);
    await page.getByRole("button", { name: copy.previousPeriod }).click();
    await expect(periodHeading).toHaveText(initialPeriod);

    await page.getByRole("button", { name: copy.nextPeriod }).click();
    await page.getByRole("button", { name: EN.common.today }).click();
    await expect(periodHeading).toHaveText(initialPeriod);

    await page.getByRole("tab", { name: copy.viewWeek }).click();
    await expect(
      page.getByRole("region", { name: copy.weekRegionLabel })
    ).toBeVisible();
    await page.getByRole("tab", { name: copy.viewDay }).click();
    await expect(
      page.getByRole("region", { name: copy.dayRegionLabel })
    ).toBeVisible();
    await page.getByRole("tab", { name: copy.viewAgenda }).click();
    await expect(
      page.getByRole("region", { name: copy.agendaRegionLabel })
    ).toBeVisible();
    await expect(page.getByText(copy.agendaEmptyTitle)).toBeVisible();
    await page.getByRole("tab", { name: copy.viewMonth }).click();
    await expect(
      page.getByRole("region", { name: copy.monthRegionLabel })
    ).toBeVisible();

    // Create an event for today; empty titles are rejected with a message.
    await page.getByRole("button", { name: copy.newEvent }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: copy.eventForm.createTitle })
    ).toBeVisible();
    await dialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();
    await expect(dialog.getByRole("alert")).toHaveText(
      copy.eventForm.titleRequired
    );
    await dialog
      .getByLabel(copy.eventForm.titleLabel)
      .fill("Design review");
    await dialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();
    await expectDialogClosed(page);
    await expect(hasToast(page, copy.eventForm.createdToast)).toBeVisible();

    const eventChipName = formatMessage(copy.entry.editEventAria, {
      title: "Design review",
    });
    await expect(
      page.getByRole("button", { name: eventChipName })
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("button", { name: eventChipName })
    ).toBeVisible();

    await page.getByRole("tab", { name: copy.viewAgenda }).click();
    await expect(page.getByText("Design review")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("tracks a habit check-in and restores it after a reload", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const copy = EN.pages.habits;
    const habits = EN.pages.habits;

    await page.goto("/habits");
    await expect(page.getByText(copy.emptyTitle)).toBeVisible();

    await page
      .getByRole("button", { name: habits.newHabit })
      .first()
      .click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: copy.newHabit })
    ).toBeVisible();
    await dialog.getByLabel(habits.form.nameLabel).fill("Read 20 minutes");
    await dialog
      .getByLabel(habits.form.descriptionLabel)
      .fill("Before bed, phone in another room.");
    await dialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();
    await expectDialogClosed(page);
    await expect(hasToast(page, habits.createdToast)).toBeVisible();
    await expect(page.getByText("Read 20 minutes")).toBeVisible();
    await expect(
      page.getByText(
        formatMessage(habits.todaySummary, { completed: "0", total: "1" })
      )
    ).toBeVisible();

    const toggleName = formatMessage(habits.toggleTodayAria, {
      name: "Read 20 minutes",
    });
    await page.getByRole("checkbox", { name: toggleName }).click();
    await expect(page.getByRole("checkbox", { name: toggleName })).toBeChecked();
    await expect(
      page.getByText(
        formatMessage(habits.todaySummary, { completed: "1", total: "1" })
      )
    ).toBeVisible();

    await page.reload();
    await expect(page.getByRole("checkbox", { name: toggleName })).toBeChecked();

    expect(errors).toEqual([]);
  });

  test("creates notes, pins one, and filters to pinned notes", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const copy = EN.pages.notes;

    await page.goto("/notes");
    await expect(page.getByText(copy.emptyTitle)).toBeVisible();

    // First note.
    await page
      .getByRole("button", { name: copy.createAction })
      .first()
      .click();
    let dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: copy.newNote })
    ).toBeVisible();
    await dialog.getByLabel(copy.titleLabel).fill("Reading list");
    await dialog.getByLabel(copy.contentLabel).fill("Books to revisit");
    await dialog.getByLabel(copy.tagsLabel).fill("ideas, personal");
    await dialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();
    await expectDialogClosed(page);
    await expect(hasToast(page, copy.createdToast)).toBeVisible();

    // Second note, left unpinned.
    await page.getByRole("button", { name: copy.createAction }).first().click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel(copy.titleLabel).fill("Scratchpad");
    await dialog.getByLabel(copy.contentLabel).fill("Quick thought");
    await dialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();
    await expectDialogClosed(page);

    const openReadingList = page.getByRole("button", {
      name: formatMessage(copy.openNoteAria, { title: "Reading list" }),
    });
    const openScratchpad = page.getByRole("button", {
      name: formatMessage(copy.openNoteAria, { title: "Scratchpad" }),
    });
    await expect(openReadingList).toBeVisible();
    await expect(openScratchpad).toBeVisible();
    await expect(page.getByText("ideas", { exact: true })).toBeVisible();
    await expect(page.getByText("personal", { exact: true })).toBeVisible();

    // Pin the reading list, then filter to pinned notes only.
    const pinButton = page.getByRole("button", {
      name: formatMessage(copy.pinToggleAria, { title: "Reading list" }),
    });
    await expect(pinButton).toHaveAttribute("aria-pressed", "false");
    await pinButton.click();
    await expect(pinButton).toHaveAttribute("aria-pressed", "true");

    const pinnedFilter = page.getByRole("button", { name: copy.pinnedOnly });
    await pinnedFilter.click();
    await expect(pinnedFilter).toHaveAttribute("aria-pressed", "true");
    await expect(openReadingList).toBeVisible();
    await expect(openScratchpad).toHaveCount(0);

    await page.reload();
    await expect(openReadingList).toBeVisible();
    await expect(openScratchpad).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: formatMessage(copy.pinToggleAria, { title: "Reading list" }),
      })
    ).toHaveAttribute("aria-pressed", "true");

    // Pinned notes sort before unpinned ones.
    const openButtons = page.getByRole("button", { name: /^Open note: / });
    await expect(openButtons.first()).toHaveAccessibleName(
      formatMessage(copy.openNoteAria, { title: "Reading list" })
    );

    expect(errors).toEqual([]);
  });

  test("navigates from the command palette and creates a task with Quick Create", async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);

    await page.goto("/");
    const palette = page.getByRole("dialog");
    // The shortcut listener attaches after hydration, so retry the keypress
    // until the client bundle is interactive instead of assuming load = hydration.
    await expect(async () => {
      if (!(await palette.isVisible())) {
        await page.keyboard.press("Control+k");
      }
      await expect(palette).toBeVisible({ timeout: 750 });
    }).toPass({ timeout: 10_000 });
    const search = palette.getByPlaceholder(EN.commandPalette.placeholder);
    await search.fill("My Tasks");
    await expect(
      palette.getByRole("option", { name: EN.nav.tasks })
    ).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/tasks$/);
    await expectDialogClosed(page);

    // Quick Create from the sidebar opens the task tab by default.
    await page.getByRole("button", { name: EN.nav.quickCreate }).first().click();
    const quickDialog = page.getByRole("dialog");
    await expect(
      quickDialog.getByRole("heading", { name: EN.quickCreate.title })
    ).toBeVisible();
    await quickDialog
      .getByLabel(EN.quickCreate.taskTitleLabel)
      .fill("Call the bank");
    await quickDialog
      .getByRole("button", { name: EN.common.create, exact: true })
      .click();
    await expectDialogClosed(page);
    await expect(hasToast(page, EN.quickCreate.taskCreatedToast)).toBeVisible();
    await expect(page.getByText("Call the bank")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Call the bank")).toBeVisible();

    expect(errors).toEqual([]);
  });
});
