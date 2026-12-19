import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OverviewShell } from "@/components/dashboard/overview-shell";
import { AppShell } from "@/components/layout/app-shell";
import { AppProviders } from "@/components/providers/app-providers";
import { getTodayISODate } from "@/lib/dates/format";
import { resetAllOrbitoData } from "@/lib/storage/backup";
import {
  DEFAULT_DASHBOARD_LAYOUT,
  loadPreferences,
} from "@/lib/storage/preferences";
import { calendarRepository } from "@/lib/storage/repositories/calendar";
import { habitsRepository } from "@/lib/storage/repositories/habits";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { persistDashboardLayout } from "@/stores/dashboard-layout-store";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function renderOverview() {
  return render(
    <AppProviders>
      <AppShell>
        <OverviewShell />
      </AppShell>
    </AppProviders>
  );
}

describe("Phase 4 dashboard integration", () => {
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
    persistDashboardLayout(DEFAULT_DASHBOARD_LAYOUT);
    await resetAllOrbitoData();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders real persisted data and updates tasks and habits from the overview", async () => {
    const todayISO = getTodayISODate();

    const taskRes = await tasksRepository.create({
      title: "Finish quarterly plan",
      description: "",
      status: "todo",
      priority: "high",
      dueDate: todayISO,
      scheduledTime: null,
      projectId: null,
      tags: [],
      subtasks: [],
      recurrence: null,
    });
    expect(taskRes.ok).toBe(true);

    const habitRes = await habitsRepository.create({
      name: "Morning walk",
      description: "",
      icon: "target",
      color: "indigo",
      frequency: { type: "daily" },
      archived: false,
    });
    expect(habitRes.ok).toBe(true);

    const eventRes = await calendarRepository.create({
      title: "Team offsite",
      description: "",
      allDay: false,
      startDate: todayISO,
      endDate: todayISO,
      startTime: "11:00",
      endTime: "12:00",
      color: "teal",
    });
    expect(eventRes.ok).toBe(true);

    renderOverview();

    expect(
      await screen.findByRole("heading", { name: "Today's progress" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Today & overdue" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Upcoming" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Quick actions" })
    ).toBeInTheDocument();
    expect(screen.getByText("Finish quarterly plan")).toBeInTheDocument();
    expect(screen.getByText("Morning walk")).toBeInTheDocument();
    expect(screen.getByText("Team offsite")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Mark task complete: Finish quarterly plan",
      })
    );

    await waitFor(async () => {
      const res = await tasksRepository.getAll();
      expect(res.ok && res.data[0]?.status).toBe("done");
    });
    expect(await screen.findByText("Task completed.")).toBeInTheDocument();
    expect(
      await screen.findByText("1 of 1 due or overdue tasks completed")
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Toggle today's completion for Morning walk",
      })
    );

    await waitFor(async () => {
      const res = await habitsRepository.getAllCompletions();
      expect(res.ok && res.data).toHaveLength(1);
      if (res.ok) {
        expect(res.data[0]?.date).toBe(todayISO);
      }
    });
    expect(
      await screen.findByText("1 of 1 completed today")
    ).toBeInTheDocument();
    expect(await screen.findByText("1-day streak")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "New habit" }));
    await waitFor(() => {
      expect(useUIStore.getState().quickCreateOpen).toBe(true);
      expect(useUIStore.getState().quickCreateTab).toBe("habit");
    });
  });

  it("persists widget visibility and order changes and restores defaults", async () => {
    const view = renderOverview();
    await screen.findByRole("heading", { name: "Today's progress" });

    fireEvent.click(screen.getByRole("button", { name: "Customize" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Customize dashboard" })
    ).toBeInTheDocument();

    fireEvent.click(
      within(dialog).getByRole("switch", { name: "Show Quick actions" })
    );
    expect(
      loadPreferences().dashboardLayout.find(
        (widget) => widget.id === "quick_actions"
      )?.visible
    ).toBe(false);

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Move Today & overdue up" })
    );
    expect(
      loadPreferences()
        .dashboardLayout.slice(0, 2)
        .map((widget) => widget.id)
    ).toEqual(["today_tasks", "today_progress"]);

    view.unmount();
    renderOverview();
    await screen.findByRole("heading", { name: "Today's progress" });
    expect(
      screen.queryByRole("heading", { name: "Quick actions" })
    ).not.toBeInTheDocument();
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .slice(0, 2)
        .map((heading) => heading.textContent)
    ).toEqual(["Today & overdue", "Today's progress"]);

    fireEvent.click(screen.getByRole("button", { name: "Customize" }));
    const reopenedDialog = await screen.findByRole("dialog");
    const restoreButton = within(reopenedDialog).getByRole("button", {
      name: "Restore defaults",
    });
    expect(restoreButton).toBeEnabled();
    fireEvent.click(restoreButton);

    expect(loadPreferences().dashboardLayout).toEqual(DEFAULT_DASHBOARD_LAYOUT);
    expect(
      await screen.findByText("Dashboard layout restored.")
    ).toBeInTheDocument();
    expect(
      within(reopenedDialog).getByRole("button", { name: "Restore defaults" })
    ).toBeDisabled();

    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(
      await screen.findByRole("heading", { name: "Quick actions" })
    ).toBeInTheDocument();
  });

  it("shows an actionable empty state when all widgets are hidden", async () => {
    persistDashboardLayout(
      DEFAULT_DASHBOARD_LAYOUT.map((widget) => ({
        ...widget,
        visible: false,
      }))
    );

    renderOverview();

    expect(
      await screen.findByRole("heading", { name: "All widgets are hidden" })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Restore defaults" }));

    expect(
      await screen.findByRole("heading", { name: "Today's progress" })
    ).toBeInTheDocument();
    expect(loadPreferences().dashboardLayout).toEqual(DEFAULT_DASHBOARD_LAYOUT);
  });
});
