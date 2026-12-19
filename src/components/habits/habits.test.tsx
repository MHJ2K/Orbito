import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HabitsShell } from "@/components/habits/habits-shell";
import { AppShell } from "@/components/layout/app-shell";
import { AppProviders } from "@/components/providers/app-providers";
import { getWeekdayOrder } from "@/features/calendar/calendar-logic";
import { getHabitWeekDates } from "@/features/habits/habit-logic";
import {
  formatLocalizedDate,
  getTodayISODate,
  toLocalDate,
} from "@/lib/dates/format";
import { enDictionary } from "@/lib/i18n/dictionaries/en";
import { faDictionary } from "@/lib/i18n/dictionaries/fa";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import { resetAllOrbitoData } from "@/lib/storage/backup";
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_STORAGE_KEY,
} from "@/lib/storage/preferences";
import { habitsRepository } from "@/lib/storage/repositories/habits";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/habits",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function renderHabits() {
  return render(
    <AppProviders>
      <AppShell>
        <HabitsShell />
      </AppShell>
    </AppProviders>
  );
}

function openHabitActions(name: string) {
  const trigger = screen.getByRole("button", {
    name: formatMessage(enDictionary.pages.habits.moreActionsAria, { name }),
  });
  fireEvent.keyDown(trigger, { key: "Enter" });
  return trigger;
}

function selectTab(name: string) {
  const tab = screen.getByRole("tab", { name });
  fireEvent.mouseDown(tab);
  fireEvent.click(tab);
}

function hasToast(title: string): boolean {
  return useToastStore
    .getState()
    .toasts.some((toast) => toast.title === title);
}

describe("Phase 5 Habits integration", () => {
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

  it("validates habit creation, persists a weekly-target habit, and restores today's check-in after remount", async () => {
    const copy = enDictionary.pages.habits;
    const todayISO = getTodayISODate();

    renderHabits();

    expect(
      await screen.findByRole("heading", { name: copy.title })
    ).toBeInTheDocument();
    expect(await screen.findByText(copy.emptyTitle)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: copy.newHabit })[0]!);

    expect(
      await screen.findByRole("heading", { name: copy.newHabit })
    ).toBeInTheDocument();

    // Empty name is rejected without persisting anything.
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.create }));
    expect(screen.getByRole("alert")).toHaveTextContent(copy.form.nameRequired);
    const emptyRepo = await habitsRepository.getAll();
    expect(emptyRepo.ok && emptyRepo.data).toHaveLength(0);

    fireEvent.change(screen.getByLabelText(copy.form.nameLabel), {
      target: { value: "Morning walk" },
    });
    fireEvent.change(screen.getByLabelText(copy.form.descriptionLabel), {
      target: { value: "Walk outside before work" },
    });

    // Switch frequency to weekly target and validate the range.
    fireEvent.click(
      screen.getByRole("button", { name: copy.form.frequencyWeeklyOption })
    );
    fireEvent.change(screen.getByLabelText(copy.form.weeklyTargetLabel), {
      target: { value: "9" },
    });
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.create }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      copy.form.weeklyTargetInvalid
    );

    fireEvent.change(screen.getByLabelText(copy.form.weeklyTargetLabel), {
      target: { value: "4" },
    });
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.create }));

    expect(
      await screen.findByRole("heading", { name: "Morning walk" })
    ).toBeInTheDocument();

    await waitFor(async () => {
      const stored = await habitsRepository.getAll();
      expect(stored.ok).toBe(true);
      if (!stored.ok) return;
      expect(stored.data).toHaveLength(1);
      expect(stored.data[0]).toMatchObject({
        name: "Morning walk",
        description: "Walk outside before work",
        frequency: { type: "weekly_target", targetPerWeek: 4 },
        archived: false,
        icon: "target",
        color: "indigo",
      });
    });

    expect(screen.getByText(formatMessage(copy.todaySummary, {
      completed: formatNumber(0, "en"),
      total: formatNumber(1, "en"),
    }))).toBeInTheDocument();
    expect(
      screen.getByText(formatMessage(copy.frequencyWeeklyTarget, {
        count: formatNumber(4, "en"),
      }))
    ).toBeInTheDocument();
    expect(
      screen.getByText(formatMessage(copy.weekProgress, {
        count: formatNumber(0, "en"),
        target: formatNumber(4, "en"),
      }))
    ).toBeInTheDocument();
    expect(screen.getByText(copy.scheduledToday)).toBeInTheDocument();

    const todayCheckbox = screen.getByRole("checkbox", {
      name: formatMessage(copy.toggleTodayAria, { name: "Morning walk" }),
    });
    fireEvent.click(todayCheckbox);

    await waitFor(async () => {
      const completions = await habitsRepository.getAllCompletions();
      expect(completions.ok).toBe(true);
      if (completions.ok) {
        expect(completions.data).toHaveLength(1);
        expect(completions.data[0]?.date).toBe(todayISO);
      }
    });

    await waitFor(() => {
      expect(
        screen.getByRole("checkbox", {
          name: formatMessage(copy.toggleTodayAria, { name: "Morning walk" }),
        })
      ).toBeChecked();
    });
    expect(screen.getByText(copy.completedToday)).toBeInTheDocument();
    // A weekly target reaches its streak only after meeting the weekly target.
    expect(screen.getByText(copy.noStreak)).toBeInTheDocument();
    expect(
      screen.getByText(formatMessage(copy.weekProgress, {
        count: formatNumber(1, "en"),
        target: formatNumber(4, "en"),
      }))
    ).toBeInTheDocument();
    expect(
      screen.getByText(formatMessage(copy.todaySummary, {
        completed: formatNumber(1, "en"),
        total: formatNumber(1, "en"),
      }))
    ).toBeInTheDocument();

    const strip = screen.getByRole("group", {
      name: formatMessage(copy.weekStripLabel, { name: "Morning walk" }),
    });
    expect(
      within(strip).getByRole("button", {
        name: formatMessage(copy.toggleDateAria, {
          name: "Morning walk",
          date: formatLocalizedDate(todayISO, "en", "medium"),
        }),
      })
    ).toHaveAttribute("aria-pressed", "true");

    // Remount simulates a refresh; persisted check-in state must be restored.
    cleanup();
    renderHabits();

    expect(
      await screen.findByRole("heading", { name: "Morning walk" })
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        screen.getByRole("checkbox", {
          name: formatMessage(copy.toggleTodayAria, { name: "Morning walk" }),
        })
      ).toBeChecked();
    });
    expect(screen.getByText(copy.completedToday)).toBeInTheDocument();
    expect(
      screen.getByText(formatMessage(copy.todaySummary, {
        completed: formatNumber(1, "en"),
        total: formatNumber(1, "en"),
      }))
    ).toBeInTheDocument();
  });

  it("builds a weekday schedule, validates empty weekday selection, and disables off-schedule days", async () => {
    const copy = enDictionary.pages.habits;
    const todayISO = getTodayISODate();
    const todayDay = toLocalDate(todayISO)?.getDay() ?? 0;
    // Choose two days that differ from the form defaults (Mon/Wed/Fri) and today.
    const targetDays = [0, 2, 4, 6].filter((day) => day !== todayDay).slice(0, 2);
    expect(targetDays).toHaveLength(2);

    function weekdayLongName(dayIndex: number): string {
      const probeDate = new Date(2026, 0, 4 + dayIndex, 12, 0, 0, 0);
      return new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(
        probeDate
      );
    }

    renderHabits();

    await screen.findByRole("heading", { name: copy.title });
    fireEvent.click(screen.getAllByRole("button", { name: copy.newHabit })[0]!);
    await screen.findByRole("heading", { name: copy.newHabit });

    fireEvent.change(screen.getByLabelText(copy.form.nameLabel), {
      target: { value: "Deep work" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: copy.form.frequencyWeekdaysOption })
    );

    // Defaults are [1, 3, 5]; turn them off and confirm empty selection fails.
    for (const dayIndex of [1, 3, 5]) {
      const button = screen.getByRole("button", {
        name: formatMessage(copy.form.weekdayAria, {
          weekday: weekdayLongName(dayIndex),
        }),
      });
      expect(button).toHaveAttribute("aria-pressed", "true");
      fireEvent.click(button);
    }
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.create }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      copy.form.weekdaysRequired
    );

    for (const dayIndex of targetDays) {
      fireEvent.click(
        screen.getByRole("button", {
          name: formatMessage(copy.form.weekdayAria, {
            weekday: weekdayLongName(dayIndex),
          }),
        })
      );
    }
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.create }));

    expect(
      await screen.findByRole("heading", { name: "Deep work" })
    ).toBeInTheDocument();

    const sortedTargetDays = [...targetDays].sort((a, b) => a - b);
    await waitFor(async () => {
      const stored = await habitsRepository.getAll();
      expect(stored.ok).toBe(true);
      if (!stored.ok) return;
      expect(stored.data).toHaveLength(1);
      expect(stored.data[0]?.frequency).toEqual({
        type: "weekdays",
        weekdays: sortedTargetDays,
      });
    });

    const orderedLabels = getWeekdayOrder("en")
      .filter((day) => sortedTargetDays.includes(day))
      .map((day) => enDictionary.pages.tasks.weekdayShort[day]);
    expect(
      screen.getByText(
        formatMessage(copy.frequencyWeekdays, {
          days: orderedLabels.join(", "),
        })
      )
    ).toBeInTheDocument();
    expect(screen.getByText(copy.noScheduledToday)).toBeInTheDocument();
    expect(screen.getByText(copy.notScheduledToday)).toBeInTheDocument();

    const todayCheckbox = screen.getByRole("checkbox", {
      name: formatMessage(copy.toggleTodayAria, { name: "Deep work" }),
    });
    expect(todayCheckbox).toBeDisabled();

    const strip = screen.getByRole("group", {
      name: formatMessage(copy.weekStripLabel, { name: "Deep work" }),
    });
    const dayButtons = within(strip).getAllByRole("button");
    const weekDates = getHabitWeekDates(todayISO);
    expect(
      dayButtons.map((button) => button.textContent?.trim() ?? "")
    ).toEqual(
      weekDates.map(
        (date) =>
          enDictionary.pages.tasks.weekdayShort[
            toLocalDate(date)?.getDay() ?? 0
          ] ?? ""
      )
    );

    const todayStripButton = within(strip).getByRole("button", {
      name: formatMessage(copy.dayNotScheduledAria, {
        name: "Deep work",
        date: formatLocalizedDate(todayISO, "en", "medium"),
      }),
    });
    expect(todayStripButton).toBeDisabled();
    expect(todayStripButton).toHaveAttribute("aria-pressed", "false");
  });

  it("edits, archives, restores, filters, and deletes habits with completion cleanup", async () => {
    const copy = enDictionary.pages.habits;
    const todayISO = getTodayISODate();
    const todayDay = toLocalDate(todayISO)?.getDay() ?? 0;
    const otherDay = (todayDay + 2) % 7;

    const activeRes = await habitsRepository.create({
      name: "Plan the week",
      description: "Review priorities",
      icon: "book",
      color: "teal",
      frequency: { type: "weekdays", weekdays: [otherDay] },
      archived: false,
    });
    expect(activeRes.ok).toBe(true);
    if (!activeRes.ok) return;

    const archivedRes = await habitsRepository.create({
      name: "Old habit",
      description: "",
      icon: "target",
      color: "slate",
      frequency: { type: "daily" },
      archived: true,
    });
    expect(archivedRes.ok).toBe(true);
    if (!archivedRes.ok) return;

    await habitsRepository.toggleCompletion(archivedRes.data.id, todayISO);
    await habitsRepository.toggleCompletion(archivedRes.data.id, "2026-12-17");

    renderHabits();

    expect(
      await screen.findByRole("heading", { name: "Plan the week" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Old habit")).not.toBeInTheDocument();

    // Edit through the actions menu.
    openHabitActions("Plan the week");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));

    expect(
      await screen.findByRole("heading", { name: copy.editHabit })
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(copy.form.nameLabel), {
      target: { value: "Weekly planning" },
    });
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.save }));

    expect(
      await screen.findByRole("heading", { name: "Weekly planning" })
    ).toBeInTheDocument();
    expect(screen.getByText("Review priorities")).toBeInTheDocument();
    await waitFor(async () => {
      const stored = await habitsRepository.getById(activeRes.data.id);
      expect(stored.ok).toBe(true);
      if (stored.ok) {
        expect(stored.data.name).toBe("Weekly planning");
        expect(stored.data.description).toBe("Review priorities");
        expect(stored.data.frequency).toEqual({
          type: "weekdays",
          weekdays: [otherDay],
        });
      }
    });
    expect(hasToast(copy.updatedToast)).toBe(true);

    // Archive the habit and confirm it leaves the active filter.
    openHabitActions("Weekly planning");
    fireEvent.click(
      await screen.findByRole("menuitem", { name: copy.archiveAction })
    );
    await waitFor(async () => {
      const stored = await habitsRepository.getById(activeRes.data.id);
      expect(stored.ok).toBe(true);
      if (stored.ok) expect(stored.data.archived).toBe(true);
    });
    expect(hasToast(copy.archivedToast)).toBe(true);
    await waitFor(() => {
      expect(screen.queryByText("Weekly planning")).not.toBeInTheDocument();
    });

    // Archived tab shows both archived habits, with check-ins disabled.
    selectTab(copy.filterArchived);
    expect(await screen.findByRole("heading", { name: "Weekly planning" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Old habit" })).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", {
        name: formatMessage(copy.toggleTodayAria, { name: "Weekly planning" }),
      })
    ).toBeDisabled();
    expect(screen.getAllByText(copy.archivedBadge).length).toBeGreaterThan(0);

    // Restore the habit; it should disappear from the archived-only filter.
    openHabitActions("Weekly planning");
    fireEvent.click(
      await screen.findByRole("menuitem", { name: copy.restoreAction })
    );
    await waitFor(async () => {
      const stored = await habitsRepository.getById(activeRes.data.id);
      expect(stored.ok).toBe(true);
      if (stored.ok) expect(stored.data.archived).toBe(false);
    });
    expect(hasToast(copy.restoredToast)).toBe(true);
    await waitFor(() => {
      expect(screen.queryByText("Weekly planning")).not.toBeInTheDocument();
    });

    // Delete the archived habit after explicit confirmation.
    openHabitActions("Old habit");
    fireEvent.click(
      await screen.findByRole("menuitem", { name: copy.deleteAction })
    );
    expect(
      await screen.findByRole("heading", { name: copy.deleteConfirmTitle })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        formatMessage(copy.deleteConfirmDescription, { name: "Old habit" })
      )
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: enDictionary.common.delete }));

    await waitFor(async () => {
      const stored = await habitsRepository.getById(archivedRes.data.id);
      expect(stored.ok).toBe(false);
      const completions = await habitsRepository.getAllCompletions();
      expect(completions.ok).toBe(true);
      if (completions.ok) expect(completions.data).toHaveLength(0);
    });
    expect(hasToast(copy.deletedToast)).toBe(true);

    expect(await screen.findByText(copy.emptyArchivedTitle)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: copy.showActiveHabits })
    );
    expect(
      await screen.findByRole("heading", { name: "Weekly planning" })
    ).toBeInTheDocument();
  });

  it("renders the Habits page in Persian RTL with Jalali dates and Saturday-first week labels", async () => {
    const faCopy = faDictionary.pages.habits;
    const todayISO = getTodayISODate();

    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ ...DEFAULT_PREFERENCES, locale: "fa" })
    );

    const habitRes = await habitsRepository.create({
      name: "مطالعه",
      description: "هر شب بیست دقیقه",
      icon: "book",
      color: "teal",
      frequency: { type: "daily" },
      archived: false,
    });
    expect(habitRes.ok).toBe(true);
    if (!habitRes.ok) return;
    await habitsRepository.toggleCompletion(habitRes.data.id, todayISO);

    renderHabits();

    expect(
      await screen.findByRole("heading", { name: faCopy.title })
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("fa");
    expect(document.documentElement.dir).toBe("rtl");

    expect(
      screen.getByText(
        formatMessage(faCopy.todaySummary, {
          completed: formatNumber(1, "fa"),
          total: formatNumber(1, "fa"),
        })
      )
    ).toBeInTheDocument();

    const todayCheckbox = screen.getByRole("checkbox", {
      name: formatMessage(faCopy.toggleTodayAria, { name: "مطالعه" }),
    });
    expect(todayCheckbox).toBeChecked();

    const strip = screen.getByRole("group", {
      name: formatMessage(faCopy.weekStripLabel, { name: "مطالعه" }),
    });
    const stripButtons = within(strip).getAllByRole("button");
    expect(stripButtons).toHaveLength(7);
    expect(stripButtons.map((button) => button.textContent?.trim() ?? "")).toEqual(
      ["ش", "ی", "د", "س", "چ", "پ", "ج"]
    );
    expect(
      within(strip).getByRole("button", {
        name: formatMessage(faCopy.toggleDateAria, {
          name: "مطالعه",
          date: formatLocalizedDate(todayISO, "fa", "medium"),
        }),
      })
    ).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(todayCheckbox);
    await waitFor(async () => {
      const completions = await habitsRepository.getAllCompletions();
      expect(completions.ok).toBe(true);
      if (completions.ok) expect(completions.data).toHaveLength(0);
    });
  });
});
