import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CalendarShell } from "@/components/calendar/calendar-shell";
import { AppShell } from "@/components/layout/app-shell";
import { AppProviders } from "@/components/providers/app-providers";
import { shiftCalendarAnchor } from "@/features/calendar/calendar-logic";
import { calculateNextRecurrenceDate } from "@/features/tasks/task-logic";
import {
  formatLocalizedDate,
  formatLocalizedMonthYear,
  getTodayISODate,
} from "@/lib/dates/format";
import { faDictionary } from "@/lib/i18n/dictionaries/fa";
import { formatMessage } from "@/lib/i18n/formatters";
import { resetAllOrbitoData } from "@/lib/storage/backup";
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_STORAGE_KEY,
} from "@/lib/storage/preferences";
import { calendarRepository } from "@/lib/storage/repositories/calendar";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/calendar",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function renderCalendar() {
  return render(
    <AppProviders>
      <AppShell>
        <CalendarShell />
      </AppShell>
    </AppProviders>
  );
}

function selectTab(name: string) {
  const tab = screen.getByRole("tab", { name });
  fireEvent.mouseDown(tab);
  fireEvent.click(tab);
}

describe("Phase 4 calendar integration", () => {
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

  it("creates, validates, edits across views, deletes, and restores events", async () => {
    const todayISO = getTodayISODate();
    renderCalendar();

    expect(
      await screen.findByRole("heading", { name: "Calendar" })
    ).toBeInTheDocument();
    await screen.findByRole("button", { name: "New event" });

    fireEvent.click(screen.getByRole("button", { name: "New event" }));
    let dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "New event" })
    ).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Please enter an event title."
    );

    fireEvent.change(within(dialog).getByLabelText("Title"), {
      target: { value: "Dentist appointment" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));

    await waitFor(async () => {
      const res = await calendarRepository.getAll();
      expect(res.ok && res.data).toHaveLength(1);
      if (res.ok) {
        expect(res.data[0]?.title).toBe("Dentist appointment");
        expect(res.data[0]?.startDate).toBe(todayISO);
        expect(res.data[0]?.endDate).toBe(todayISO);
        expect(res.data[0]?.startTime).toBe("09:00");
        expect(res.data[0]?.endTime).toBe("10:00");
      }
    });
    expect(await screen.findByText("Event created.")).toBeInTheDocument();
    expect(
      await screen.findByRole("button", {
        name: "Edit event: Dentist appointment",
      })
    ).toBeInTheDocument();

    selectTab("Week");
    const weekRegion = await screen.findByRole("region", {
      name: "Week calendar",
    });
    expect(
      within(weekRegion).getByRole("button", {
        name: "Edit event: Dentist appointment",
      })
    ).toBeInTheDocument();

    selectTab("Day");
    const dayRegion = await screen.findByRole("region", {
      name: "Day schedule",
    });
    fireEvent.click(
      within(dayRegion).getByRole("button", {
        name: "Edit event: Dentist appointment",
      })
    );
    dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Edit event" })
    ).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText("Title"), {
      target: { value: "Dentist follow-up" },
    });
    fireEvent.click(
      within(dialog).getByRole("switch", { name: "All-day event" })
    );
    expect(
      within(dialog).queryByLabelText("Start time")
    ).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(async () => {
      const res = await calendarRepository.getAll();
      expect(res.ok && res.data).toHaveLength(1);
      if (res.ok) {
        expect(res.data[0]?.title).toBe("Dentist follow-up");
        expect(res.data[0]?.allDay).toBe(true);
        expect(res.data[0]?.startTime).toBeNull();
        expect(res.data[0]?.endTime).toBeNull();
      }
    });
    expect(await screen.findByText("Event updated.")).toBeInTheDocument();
    const updatedDayRegion = await screen.findByRole("region", {
      name: "Day schedule",
    });
    expect(
      within(updatedDayRegion).getByRole("button", {
        name: "Edit event: Dentist follow-up",
      })
    ).toBeInTheDocument();
    expect(within(updatedDayRegion).getByText("All day")).toBeInTheDocument();

    selectTab("Agenda");
    const agendaRegion = await screen.findByRole("region", {
      name: "Upcoming agenda",
    });
    expect(
      within(agendaRegion).getByText("Dentist follow-up")
    ).toBeInTheDocument();
    fireEvent.click(
      within(agendaRegion).getByRole("button", {
        name: "Edit event: Dentist follow-up",
      })
    );
    dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Delete event" })
    );

    const confirmDialog = await screen.findByRole("dialog");
    expect(
      within(confirmDialog).getByRole("heading", { name: "Delete event?" })
    ).toBeInTheDocument();
    expect(
      within(confirmDialog).getByText(
        "“Dentist follow-up” will be removed from your local calendar."
      )
    ).toBeInTheDocument();
    fireEvent.click(within(confirmDialog).getByRole("button", { name: "Delete" }));

    await waitFor(async () => {
      const res = await calendarRepository.getAll();
      expect(res.ok && res.data).toHaveLength(0);
    });
    expect(await screen.findByText("Event deleted.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(async () => {
      const res = await calendarRepository.getAll();
      expect(res.ok && res.data).toHaveLength(1);
      if (res.ok) {
        expect(res.data[0]?.title).toBe("Dentist follow-up");
      }
    });
    expect(await screen.findByText("Event restored.")).toBeInTheDocument();
    expect(
      await screen.findByRole("button", {
        name: "Edit event: Dentist follow-up",
      })
    ).toBeInTheDocument();
  });

  it("navigates periods with previous, next, and today controls", async () => {
    const todayISO = getTodayISODate();
    renderCalendar();
    await screen.findByRole("button", { name: "New event" });

    const initialLabel = formatLocalizedMonthYear(todayISO, "en");
    expect(
      await screen.findByRole("heading", { name: initialLabel })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Today" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Next period" }));
    const nextMonthISO = shiftCalendarAnchor(todayISO, "month", 1, "en");
    expect(
      await screen.findByRole("heading", {
        name: formatLocalizedMonthYear(nextMonthISO, "en"),
      })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Previous period" }));
    expect(
      await screen.findByRole("heading", { name: initialLabel })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Previous period" }));
    const previousMonthISO = shiftCalendarAnchor(todayISO, "month", -1, "en");
    expect(
      await screen.findByRole("heading", {
        name: formatLocalizedMonthYear(previousMonthISO, "en"),
      })
    ).toBeInTheDocument();

    const todayButton = screen.getByRole("button", { name: "Today" });
    expect(todayButton).toBeEnabled();
    fireEvent.click(todayButton);
    expect(
      await screen.findByRole("heading", { name: initialLabel })
    ).toBeInTheDocument();
  });

  it("completes a scheduled recurring task from the calendar", async () => {
    const todayISO = getTodayISODate();
    const recurrence = { frequency: "daily" as const, interval: 1 };
    const created = await tasksRepository.create({
      title: "Daily review",
      description: "",
      status: "todo",
      priority: "medium",
      dueDate: todayISO,
      scheduledTime: "09:00",
      projectId: null,
      tags: [],
      subtasks: [],
      recurrence,
    });
    expect(created.ok).toBe(true);

    renderCalendar();

    fireEvent.click(
      await screen.findByRole("checkbox", {
        name: "Mark task complete: Daily review",
      })
    );

    await waitFor(async () => {
      const res = await tasksRepository.getAll();
      expect(res.ok && res.data).toHaveLength(2);
      if (!res.ok) return;
      expect(
        res.data.some(
          (task) => task.status === "done" && task.dueDate === todayISO
        )
      ).toBe(true);
      expect(
        res.data.some(
          (task) =>
            task.status === "todo" &&
            task.dueDate ===
              calculateNextRecurrenceDate(todayISO, recurrence, todayISO)
        )
      ).toBe(true);
    });
    expect(
      await screen.findByText(
        "Task completed and next occurrence scheduled."
      )
    ).toBeInTheDocument();
  });

  it("renders the Persian month grid in RTL with a Saturday-first week", async () => {
    const todayISO = getTodayISODate();
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ ...DEFAULT_PREFERENCES, locale: "fa" })
    );

    renderCalendar();

    const faCopy = faDictionary.pages.calendar;
    expect(
      await screen.findByRole("heading", { name: faCopy.title })
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.lang).toBe("fa");
      expect(document.documentElement.dir).toBe("rtl");
    });

    const region = await screen.findByRole("region", {
      name: faCopy.monthRegionLabel,
    });
    const weekdayHeader = region.firstElementChild;
    expect(weekdayHeader).not.toBeNull();
    const renderedWeekdays = Array.from(weekdayHeader?.children ?? []).map(
      (element) => element.textContent
    );
    const jsDayOrder = [6, 0, 1, 2, 3, 4, 5];
    expect(renderedWeekdays).toEqual(
      jsDayOrder.map((dayIndex) => faDictionary.pages.tasks.weekdayShort[dayIndex])
    );
    expect(renderedWeekdays[0]).toBe(
      faDictionary.pages.tasks.weekdayShort[6]
    );

    const todayLabel = formatMessage(faCopy.entry.viewDayAria, {
      date: formatLocalizedDate(todayISO, "fa", "full"),
    });
    expect(
      await screen.findByRole("button", { name: todayLabel })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `${faCopy.activeCalendarSystem}: ${faDictionary.locale.jalali}`
      )
    ).toBeInTheDocument();
  });
});
