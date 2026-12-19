import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { addDays, subDays } from "date-fns";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InsightsShell } from "@/components/insights/insights-shell";
import { AppShell } from "@/components/layout/app-shell";
import { AppProviders } from "@/components/providers/app-providers";
import {
  formatISODateFromDate,
  formatLocalizedDate,
  getTodayISODate,
  toLocalDate,
} from "@/lib/dates/format";
import { enDictionary } from "@/lib/i18n/dictionaries/en";
import { faDictionary } from "@/lib/i18n/dictionaries/fa";
import {
  formatMessage,
  formatNumber,
  formatPercent,
} from "@/lib/i18n/formatters";
import { resetAllOrbitoData } from "@/lib/storage/backup";
import type { StorageResult } from "@/lib/storage/errors";
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_STORAGE_KEY,
} from "@/lib/storage/preferences";
import { habitsRepository } from "@/lib/storage/repositories/habits";
import { projectsRepository } from "@/lib/storage/repositories/projects";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/insights",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function renderInsights() {
  return render(
    <AppProviders>
      <AppShell>
        <InsightsShell />
      </AppShell>
    </AppProviders>
  );
}

function unwrap<T>(result: StorageResult<T>): T {
  if (!result.ok) {
    throw new Error(result.error.message);
  }
  return result.data;
}

function isoDay(todayDate: Date, offsetDays: number): string {
  return formatISODateFromDate(addDays(todayDate, offsetDays));
}

function localNoonTimestamp(todayDate: Date, offsetDays: number): string {
  const date = addDays(todayDate, offsetDays);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    12,
    0,
    0
  ).toISOString();
}

async function seedInsightsData(): Promise<void> {
  const today = getTodayISODate();
  const todayDate = toLocalDate(today);
  if (!todayDate) throw new Error("Invalid test today");

  const project = unwrap(
    await projectsRepository.create({
      name: "Launch",
      description: "",
      color: "indigo",
      icon: "folder",
      status: "active",
      startDate: isoDay(todayDate, -20),
      deadline: null,
    })
  );

  const taskBase = {
    description: "",
    scheduledTime: null,
    tags: [],
    subtasks: [],
    recurrence: null,
  };

  unwrap(
    await tasksRepository.create({
      ...taskBase,
      title: "Ship release",
      status: "done",
      priority: "medium",
      dueDate: null,
      projectId: project.id,
      completedAt: localNoonTimestamp(todayDate, 0),
    })
  );
  unwrap(
    await tasksRepository.create({
      ...taskBase,
      title: "Old win",
      status: "done",
      priority: "low",
      dueDate: null,
      projectId: null,
      completedAt: localNoonTimestamp(todayDate, -10),
    })
  );
  unwrap(
    await tasksRepository.create({
      ...taskBase,
      title: "Overdue task",
      status: "in_progress",
      priority: "urgent",
      dueDate: isoDay(todayDate, -1),
      projectId: project.id,
    })
  );
  unwrap(
    await tasksRepository.create({
      ...taskBase,
      title: "Due today",
      status: "todo",
      priority: "high",
      dueDate: today,
      projectId: null,
    })
  );
  unwrap(
    await tasksRepository.create({
      ...taskBase,
      title: "Someday",
      status: "todo",
      priority: "low",
      dueDate: null,
      projectId: null,
    })
  );

  const readHabit = unwrap(
    await habitsRepository.create({
      name: "Read",
      description: "",
      icon: "book",
      color: "teal",
      frequency: { type: "daily" },
      archived: false,
    })
  );
  unwrap(
    await habitsRepository.create({
      name: "Stretch",
      description: "",
      icon: "activity",
      color: "emerald",
      frequency: { type: "daily" },
      archived: false,
    })
  );

  unwrap(await habitsRepository.toggleCompletion(readHabit.id, today));
  unwrap(
    await habitsRepository.toggleCompletion(readHabit.id, isoDay(todayDate, -1))
  );
  unwrap(
    await habitsRepository.toggleCompletion(
      readHabit.id,
      isoDay(todayDate, -10)
    )
  );
}

function getKpiCard(label: string): HTMLElement {
  const labelNode = screen
    .getAllByText(label)
    .find((element) => element.tagName === "DT");
  if (!labelNode?.parentElement) {
    throw new Error(`KPI card "${label}" was not found.`);
  }
  return labelNode.parentElement;
}

describe("Phase 6 Insights integration", () => {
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
  });

  it("shows a meaningful empty state with links to create activity", async () => {
    const copy = enDictionary.pages.insights;
    renderInsights();

    expect(
      await screen.findByRole("heading", { name: copy.title })
    ).toBeInTheDocument();
    expect(await screen.findByText(copy.emptyTitle)).toBeInTheDocument();
    expect(screen.getByText(copy.emptyDescription)).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: copy.emptyTasksAction })
    ).toHaveAttribute("href", "/tasks");
    expect(
      screen.getByRole("link", { name: copy.emptyHabitsAction })
    ).toHaveAttribute("href", "/habits");
  });

  it("renders accurate metrics, charts, and breakdowns from persisted data", async () => {
    const copy = enDictionary.pages.insights;
    const today = getTodayISODate();
    const todayDate = toLocalDate(today);
    if (!todayDate) throw new Error("Invalid test today");

    await seedInsightsData();
    renderInsights();

    expect(await screen.findByText(copy.kpi.completionRate)).toBeInTheDocument();

    const weekStart = formatISODateFromDate(subDays(todayDate, 6));
    expect(
      screen.getByText(
        formatMessage(copy.rangePeriod, {
          start: formatLocalizedDate(weekStart, "en", "medium"),
          end: formatLocalizedDate(today, "en", "medium"),
        })
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: copy.range7 })
    ).toHaveAttribute("aria-pressed", "true");

    const completedCard = getKpiCard(copy.kpi.tasksCompleted);
    expect(
      within(completedCard).getByText(formatNumber(1, "en"))
    ).toBeInTheDocument();
    expect(
      within(completedCard).getByText(
        formatMessage(copy.kpi.tasksCompletedHint, { days: "7" })
      )
    ).toBeInTheDocument();

    // Completion rate is clearly defined as done tasks ÷ all stored tasks.
    const rateCard = getKpiCard(copy.kpi.completionRate);
    expect(
      within(rateCard).getByText(formatPercent(40, "en"))
    ).toBeInTheDocument();
    expect(
      within(rateCard).getByText(
        formatMessage(copy.kpi.completionRateHint, { done: "2", total: "5" })
      )
    ).toBeInTheDocument();
    expect(
      within(rateCard).getByText(copy.kpi.completionRateDefinition)
    ).toBeInTheDocument();

    const openCard = getKpiCard(copy.kpi.openTasks);
    expect(within(openCard).getByText("3")).toBeInTheDocument();
    expect(
      within(openCard).getByText(
        formatMessage(copy.kpi.openTasksHint, { overdue: "1", due: "1" })
      )
    ).toBeInTheDocument();

    const habitCard = getKpiCard(copy.kpi.habitCheckIns);
    expect(within(habitCard).getByText("2")).toBeInTheDocument();
    expect(
      within(habitCard).getByText(
        formatMessage(copy.kpi.habitCheckInsHint, { days: "7" })
      )
    ).toBeInTheDocument();

    // Accessible table alternative mirrors each daily chart point.
    const tasksTable = screen.getByRole("table", {
      name: copy.charts.tasksTableCaption,
    });
    const taskRows = within(tasksTable).getAllByRole("row");
    expect(taskRows).toHaveLength(8);
    expect(within(taskRows[7]!).getByRole("rowheader")).toHaveTextContent(
      formatLocalizedDate(today, "en", "medium")
    );
    expect(within(taskRows[7]!).getByText("1")).toBeInTheDocument();
    expect(
      within(taskRows[6]!).getByRole("rowheader")).toHaveTextContent(
      formatLocalizedDate(isoDay(todayDate, -1), "en", "medium")
    );
    expect(within(taskRows[6]!).getByText("0")).toBeInTheDocument();

    const habitsTable = screen.getByRole("table", {
      name: copy.charts.habitsTableCaption,
    });
    const habitRows = within(habitsTable).getAllByRole("row");
    expect(habitRows).toHaveLength(8);
    expect(within(habitRows[7]!).getByText("1")).toBeInTheDocument();
    expect(within(habitRows[6]!).getByText("1")).toBeInTheDocument();

    // Habit consistency: real streak and check-in counts, no invented history.
    const readSummary = `${formatMessage(copy.habitConsistency.checkInsInRangeOther, {
      count: "2",
    })} · ${formatMessage(copy.habitConsistency.streakDays, { count: "2" })}`;
    expect(screen.getByText(readSummary)).toBeInTheDocument();
    const stretchSummary = `${formatMessage(copy.habitConsistency.checkInsInRangeOther, {
      count: "0",
    })} · ${copy.habitConsistency.noStreak}`;
    expect(screen.getByText(stretchSummary)).toBeInTheDocument();

    // Open tasks grouped by priority.
    expect(screen.getAllByText("1 open")).toHaveLength(3);
    expect(screen.getByText("0 open")).toBeInTheDocument();
    expect(screen.getByText("Urgent")).toBeInTheDocument();

    // Project progress from linked tasks plus the unassigned bucket.
    expect(screen.getByText("1 of 2 tasks completed")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("No project")).toBeInTheDocument();
    expect(screen.getByText("1 of 3 tasks completed")).toBeInTheDocument();
    expect(screen.getByText("33%")).toBeInTheDocument();

    // Switching to the 30-day window widens range-based counts only.
    fireEvent.click(screen.getByRole("button", { name: copy.range30 }));
    await waitFor(() => {
      expect(
        within(getKpiCard(copy.kpi.tasksCompleted)).getByText("2")
      ).toBeInTheDocument();
    });
    expect(
      within(getKpiCard(copy.kpi.habitCheckIns)).getByText("3")
    ).toBeInTheDocument();
    expect(getKpiCard(copy.kpi.completionRate)).toHaveTextContent(
      formatPercent(40, "en")
    );
    expect(
      within(
        screen.getByRole("table", { name: copy.charts.tasksTableCaption })
      ).getAllByRole("row")
    ).toHaveLength(31);

    // Refreshing after persisted changes updates metrics automatically.
    const added = unwrap(
      await tasksRepository.create({
        title: "Fresh completion",
        description: "",
        status: "done",
        priority: "high",
        dueDate: null,
        scheduledTime: null,
        projectId: null,
        tags: [],
        subtasks: [],
        recurrence: null,
      })
    );
    expect(added.status).toBe("done");
    useUIStore.getState().bumpDataVersion();

    await waitFor(() => {
      expect(getKpiCard(copy.kpi.completionRate)).toHaveTextContent("50%");
    });
    expect(
      within(getKpiCard(copy.kpi.tasksCompleted)).getByText("3")
    ).toBeInTheDocument();
  });

  it("renders Persian RTL labels, Jalali dates, and Persian numerals", async () => {
    const copy = faDictionary.pages.insights;
    const today = getTodayISODate();
    const todayDate = toLocalDate(today);
    if (!todayDate) throw new Error("Invalid test today");

    await seedInsightsData();
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ ...DEFAULT_PREFERENCES, locale: "fa" })
    );
    renderInsights();

    expect(
      await screen.findByRole("heading", { name: copy.title })
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.lang).toBe("fa");
      expect(document.documentElement.dir).toBe("rtl");
    });

    const weekStart = formatISODateFromDate(subDays(todayDate, 6));
    expect(
      await screen.findByText(
        formatMessage(copy.rangePeriod, {
          start: formatLocalizedDate(weekStart, "fa", "medium"),
          end: formatLocalizedDate(today, "fa", "medium"),
        })
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: copy.range7 })
    ).toHaveTextContent(copy.range7);

    const rateCard = getKpiCard(copy.kpi.completionRate);
    expect(
      within(rateCard).getByText(formatPercent(40, "fa"))
    ).toBeInTheDocument();
    expect(
      within(rateCard).getByText(
        formatMessage(copy.kpi.completionRateHint, {
          done: formatNumber(2, "fa"),
          total: formatNumber(5, "fa"),
        })
      )
    ).toBeInTheDocument();

    const completedCard = getKpiCard(copy.kpi.tasksCompleted);
    expect(
      within(completedCard).getByText(
        formatMessage(copy.kpi.tasksCompletedHint, {
          days: formatNumber(7, "fa"),
        })
      )
    ).toBeInTheDocument();
    expect(
      within(completedCard).getByText(formatNumber(1, "fa"))
    ).toBeInTheDocument();

    const openCard = getKpiCard(copy.kpi.openTasks);
    expect(
      within(openCard).getByText(
        formatMessage(copy.kpi.openTasksHint, {
          overdue: formatNumber(1, "fa"),
          due: formatNumber(1, "fa"),
        })
      )
    ).toBeInTheDocument();

    // Priority labels and counts are localized.
    expect(screen.getByText(faDictionary.taskPriority.urgent)).toBeInTheDocument();
    expect(
      screen.getAllByText(
        formatMessage(copy.priority.count, { count: formatNumber(1, "fa") })
      )
    ).toHaveLength(3);

    // Jalali date labels and Persian numerals appear in the accessible table.
    const tasksTable = screen.getByRole("table", {
      name: copy.charts.tasksTableCaption,
    });
    const taskRows = within(tasksTable).getAllByRole("row");
    expect(taskRows).toHaveLength(8);
    expect(within(taskRows[7]!).getByRole("rowheader")).toHaveTextContent(
      formatLocalizedDate(today, "fa", "medium")
    );
    expect(
      within(taskRows[7]!).getByText(formatNumber(1, "fa"))
    ).toBeInTheDocument();
    expect(
      within(taskRows[6]!).getByText(formatNumber(0, "fa"))
    ).toBeInTheDocument();

    const readSummary = `${formatMessage(copy.habitConsistency.checkInsInRangeOther, {
      count: formatNumber(2, "fa"),
    })} · ${formatMessage(copy.habitConsistency.streakDays, {
      count: formatNumber(2, "fa"),
    })}`;
    expect(screen.getByText(readSummary)).toBeInTheDocument();

    expect(
      screen.getByText(
        formatMessage(copy.projects.progressSummaryOther, {
          completed: formatNumber(1, "fa"),
          total: formatNumber(2, "fa"),
        })
      )
    ).toBeInTheDocument();
    expect(screen.getByText(formatPercent(50, "fa"))).toBeInTheDocument();
  });

  it("shows a load error with retry that recovers from local storage failures", async () => {
    const copy = enDictionary.pages.insights;
    const todayDate = toLocalDate(getTodayISODate());
    if (!todayDate) throw new Error("Invalid test today");

    unwrap(
      await tasksRepository.create({
        title: "Recovered task",
        description: "",
        status: "done",
        priority: "medium",
        dueDate: null,
        scheduledTime: null,
        projectId: null,
        tags: [],
        subtasks: [],
        recurrence: null,
        completedAt: localNoonTimestamp(todayDate, 0),
      })
    );

    const spy = vi.spyOn(tasksRepository, "getAll").mockResolvedValueOnce({
      ok: false,
      error: { code: "IDB_UNAVAILABLE", message: "Storage is unavailable." },
    });

    renderInsights();

    expect(
      await screen.findByText(enDictionary.common.loadErrorTitle)
    ).toBeInTheDocument();
    expect(screen.getByText(enDictionary.storage.errorGeneric)).toBeInTheDocument();
    expect(screen.queryByText(copy.kpi.completionRate)).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: enDictionary.common.retry })
    );

    expect(await screen.findByText(copy.kpi.completionRate)).toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(2);
    expect(
      within(getKpiCard(copy.kpi.tasksCompleted)).getByText("1")
    ).toBeInTheDocument();
  });
});
