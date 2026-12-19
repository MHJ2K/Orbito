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
import { ProjectBoardShell } from "@/components/projects/project-board-shell";
import { ProjectDetailShell } from "@/components/projects/project-detail-shell";
import { ProjectsShell } from "@/components/projects/projects-shell";
import { AppProviders } from "@/components/providers/app-providers";
import { TasksShell } from "@/components/tasks/tasks-shell";
import { formatLocalizedDate, getTodayISODate } from "@/lib/dates/format";
import { resetAllOrbitoData } from "@/lib/storage/backup";
import { projectsRepository } from "@/lib/storage/repositories/projects";
import { taskStatusesRepository } from "@/lib/storage/repositories/task-statuses";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/tasks",
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

describe("Phase 3 Tasks and Projects integration", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
    mockPush.mockReset();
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

  it("creates, completes (with recurrence), filters, and switches task views", async () => {
    render(
      <AppProviders>
        <AppShell>
          <TasksShell />
        </AppShell>
      </AppProviders>
    );

    const createBtn = await screen.findByRole("button", { name: "Create task" });
    fireEvent.click(createBtn);

    fireEvent.change(await screen.findByLabelText("Title"), {
      target: { value: "Daily standup" },
    });
    const todayISO = getTodayISODate();
    fireEvent.click(screen.getByLabelText("Due date"));
    fireEvent.click(
      await screen.findByRole("button", {
        name: formatLocalizedDate(todayISO, "en", "full"),
      })
    );

    // Click Create button inside dialog form
    const submitButtons = screen.getAllByRole("button", { name: "Create" });
    fireEvent.click(submitButtons[submitButtons.length - 1]!);

    expect(await screen.findByText("Daily standup")).toBeInTheDocument();

    // Complete task and verify status persists
    const completeCheckbox = screen.getByRole("checkbox", {
      name: "Mark task complete",
    });
    fireEvent.click(completeCheckbox);

    await waitFor(async () => {
      const all = await tasksRepository.getAll();
      expect(all.ok).toBe(true);
      if (all.ok) {
        expect(all.data[0]?.status).toBe("done");
      }
    });

    // Switch to Board view and confirm columns render
    const boardTab = screen.getByRole("tab", { name: "Board" });
    fireEvent.mouseDown(boardTab);
    fireEvent.click(boardTab);
    expect(await screen.findByRole("region", { name: "Done" })).toBeInTheDocument();

    // Switch to Schedule view
    const scheduleTab = screen.getByRole("tab", { name: "Schedule" });
    fireEvent.mouseDown(scheduleTab);
    fireEvent.click(scheduleTab);
    expect(await screen.findByText("Daily standup")).toBeInTheDocument();
  });

  it("calculates real project progress and unlinks tasks safely on project deletion", async () => {
    const projectRes = await projectsRepository.create({
      name: "Release Prep",
      description: "Final checks",
      color: "teal",
      icon: "target",
      status: "active",
      startDate: "2026-12-01",
      deadline: "2026-12-30",
    });
    expect(projectRes.ok).toBe(true);
    if (!projectRes.ok) return;

    await tasksRepository.create({
      title: "Done task",
      description: "",
      status: "done",
      priority: "medium",
      dueDate: null,
      scheduledTime: null,
      projectId: projectRes.data.id,
      tags: [],
      subtasks: [],
      recurrence: null,
    });
    await tasksRepository.create({
      title: "Open task",
      description: "",
      status: "todo",
      priority: "high",
      dueDate: null,
      scheduledTime: null,
      projectId: projectRes.data.id,
      tags: [],
      subtasks: [],
      recurrence: null,
    });

    render(
      <AppProviders>
        <AppShell>
          <ProjectDetailShell projectId={projectRes.data.id} />
        </AppShell>
      </AppProviders>
    );

    expect(
      await screen.findByRole("heading", { name: "Release Prep" })
    ).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    // Task columns live on the project's dedicated board page.
    expect(screen.queryByRole("region", { name: "To do" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open board" })).toHaveAttribute(
      "href",
      `/projects/${projectRes.data.id}/board`
    );

    // Delete project keeping tasks unlinked
    fireEvent.click(screen.getByRole("button", { name: "Delete project" }));
    const confirmDeleteButtons = await screen.findAllByRole("button", {
      name: "Delete project",
    });
    fireEvent.click(confirmDeleteButtons[confirmDeleteButtons.length - 1]!);

    await waitFor(async () => {
      const remainingTasks = await tasksRepository.getAll();
      expect(remainingTasks.ok).toBe(true);
      if (remainingTasks.ok) {
        expect(remainingTasks.data).toHaveLength(2);
        expect(remainingTasks.data.every((t) => t.projectId === null)).toBe(
          true
        );
      }
    });
  });

  it("manages project board columns, inline cards, and cross-column moves", async () => {
    const projectRes = await projectsRepository.create({
      name: "Launch board",
      description: "Board workflow",
      color: "teal",
      icon: "target",
      status: "active",
      startDate: "2026-12-01",
      deadline: null,
    });
    if (!projectRes.ok) throw new Error("Project was not created.");
    const project = projectRes.data;

    render(
      <AppProviders>
        <AppShell>
          <ProjectBoardShell projectId={project.id} />
        </AppShell>
      </AppProviders>
    );

    expect(
      await screen.findByRole("heading", { name: "Launch board" })
    ).toBeInTheDocument();
    const projectNav = screen.getByRole("navigation", {
      name: "Project views",
    });
    expect(
      within(projectNav).getByRole("link", { name: "Overview" })
    ).toHaveAttribute("href", `/projects/${project.id}`);
    expect(
      within(projectNav).getByRole("link", { name: "Board" })
    ).toHaveAttribute("href", `/projects/${project.id}/board`);
    expect(
      await screen.findByRole("region", { name: "To do" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "In progress" })
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Done" })).toBeInTheDocument();

    // Inline quick add creates a card directly in the column's status.
    const progressColumn = screen.getByRole("region", { name: "In progress" });
    fireEvent.click(
      within(progressColumn).getByRole("button", {
        name: "Add a card to In progress",
      })
    );
    fireEvent.change(
      within(progressColumn).getByLabelText("Add a card to In progress"),
      { target: { value: "Design schema" } }
    );
    fireEvent.click(
      within(progressColumn).getByRole("button", { name: "Add card" })
    );

    expect(
      await within(screen.getByRole("region", { name: "In progress" })).findByText(
        "Design schema"
      )
    ).toBeInTheDocument();
    await waitFor(async () => {
      const all = await tasksRepository.getAll();
      expect(all.ok).toBe(true);
      if (all.ok) {
        const created = all.data.find((task) => task.title === "Design schema");
        expect(created?.projectId).toBe(project.id);
        expect(created?.status).toBe(`${project.id}:in_progress`);
      }
    });

    // Moving through the card menu updates status, completion, and progress.
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Actions: Design schema" }),
      { key: "Enter" }
    );
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Move to status: Done" })
    );
    await waitFor(async () => {
      const all = await tasksRepository.getAll();
      if (all.ok) {
        const moved = all.data.find((task) => task.title === "Design schema");
        expect(moved?.status).toBe(`${project.id}:done`);
        expect(moved?.completedAt).not.toBeNull();
      }
    });
    expect(await screen.findByText("1/1 Completed")).toBeInTheDocument();

    // Create a custom column.
    fireEvent.click(screen.getByRole("button", { name: "New column" }));
    const createDialog = await screen.findByRole("dialog");
    expect(
      within(createDialog).getByRole("heading", { name: "New column" })
    ).toBeInTheDocument();
    fireEvent.change(within(createDialog).getByLabelText("Column name"), {
      target: { value: "Review" },
    });
    fireEvent.click(
      within(createDialog).getByRole("button", { name: "Create" })
    );
    expect(
      await screen.findByRole("region", { name: "Review" })
    ).toBeInTheDocument();

    // Rename the column.
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Column actions: Review" }),
      { key: "Enter" }
    );
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Edit column" })
    );
    const editDialog = await screen.findByRole("dialog");
    const nameInput = within(editDialog).getByLabelText("Column name");
    expect(nameInput).toHaveValue("Review");
    fireEvent.change(nameInput, { target: { value: "QA" } });
    fireEvent.click(within(editDialog).getByRole("button", { name: "Save" }));
    expect(
      await screen.findByRole("region", { name: "QA" })
    ).toBeInTheDocument();

    // Add a card to the renamed column, then delete the column and move it.
    const qaColumn = screen.getByRole("region", { name: "QA" });
    fireEvent.click(
      within(qaColumn).getByRole("button", { name: "Add a card to QA" })
    );
    fireEvent.change(within(qaColumn).getByLabelText("Add a card to QA"), {
      target: { value: "Review copy" },
    });
    fireEvent.click(
      within(qaColumn).getByRole("button", { name: "Add card" })
    );
    expect(await screen.findByText("Review copy")).toBeInTheDocument();

    fireEvent.keyDown(
      screen.getByRole("button", { name: "Column actions: QA" }),
      { key: "Enter" }
    );
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Delete column" })
    );
    const deleteDialog = await screen.findByRole("dialog");
    expect(
      within(deleteDialog).getByRole("heading", { name: "Delete “QA”?" })
    ).toBeInTheDocument();
    fireEvent.click(
      within(deleteDialog).getByRole("button", { name: "Delete" })
    );

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(
        screen.queryByRole("region", { name: "QA" })
      ).not.toBeInTheDocument();
    });
    expect(
      within(await screen.findByRole("region", { name: "To do" })).getByText(
        "Review copy"
      )
    ).toBeInTheDocument();
    await waitFor(async () => {
      const statuses = await taskStatusesRepository.getByScope(project.id);
      expect(statuses.ok).toBe(true);
      if (statuses.ok) {
        expect(statuses.data.map((status) => status.name)).not.toContain("QA");
      }
      const all = await tasksRepository.getAll();
      if (all.ok) {
        const moved = all.data.find((task) => task.title === "Review copy");
        expect(moved?.status).toBe(`${project.id}:todo`);
      }
    });
  });

  it("shows each project's own columns on the all-projects board and scopes via the Project filter", async () => {
    const contentRes = await projectsRepository.create({
      name: "Content",
      description: "Editorial work",
      color: "violet",
      icon: "folder",
      status: "active",
      startDate: "2026-12-01",
      deadline: null,
    });
    if (!contentRes.ok) throw new Error("Project was not created.");
    const content = contentRes.data;
    const editingRes = await taskStatusesRepository.create({
      projectId: content.id,
      name: "Editing",
      color: "amber",
      kind: "in_progress",
    });
    if (!editingRes.ok) throw new Error("Status was not created.");

    const handbookRes = await projectsRepository.create({
      name: "Handbook",
      description: "Reference docs",
      color: "teal",
      icon: "book-open",
      status: "active",
      startDate: "2026-12-01",
      deadline: null,
    });
    if (!handbookRes.ok) throw new Error("Project was not created.");
    const handbook = handbookRes.data;
    const reviewRes = await taskStatusesRepository.create({
      projectId: handbook.id,
      name: "Review",
      color: "violet",
      kind: "in_progress",
    });
    if (!reviewRes.ok) throw new Error("Status was not created.");
    const publishedRes = await taskStatusesRepository.create({
      projectId: handbook.id,
      name: "Published",
      color: "emerald",
      kind: "done",
    });
    if (!publishedRes.ok) throw new Error("Status was not created.");

    await tasksRepository.create({
      title: "Project task",
      description: "",
      status: "todo",
      priority: "medium",
      dueDate: null,
      scheduledTime: null,
      projectId: content.id,
      tags: [],
      subtasks: [],
      recurrence: null,
    });
    await tasksRepository.create({
      title: "Handbook task",
      description: "",
      status: "todo",
      priority: "medium",
      dueDate: null,
      scheduledTime: null,
      projectId: handbook.id,
      tags: [],
      subtasks: [],
      recurrence: null,
    });
    await tasksRepository.create({
      title: "Inbox task",
      description: "",
      status: "todo",
      priority: "medium",
      dueDate: null,
      scheduledTime: null,
      projectId: null,
      tags: [],
      subtasks: [],
      recurrence: null,
    });

    render(
      <AppProviders>
        <AppShell>
          <TasksShell />
        </AppShell>
      </AppProviders>
    );

    expect(await screen.findByText("Project task")).toBeInTheDocument();
    const boardTab = screen.getByRole("tab", { name: "Board" });
    fireEvent.mouseDown(boardTab);
    fireEvent.click(boardTab);

    // All projects: every project renders its own real columns, not shared buckets.
    const contentSection = await screen.findByRole("region", {
      name: "Content",
    });
    const handbookSection = screen.getByRole("region", { name: "Handbook" });
    const unassignedSection = screen.getByRole("region", {
      name: "No project",
    });

    expect(
      within(contentSection).getByRole("region", { name: "Editing" })
    ).toBeInTheDocument();
    expect(
      within(contentSection).getByRole("region", { name: "To do" })
    ).toHaveTextContent("Project task");
    expect(
      within(contentSection).queryByRole("region", { name: "Review" })
    ).not.toBeInTheDocument();

    expect(
      within(handbookSection).getByRole("region", { name: "Review" })
    ).toBeInTheDocument();
    expect(
      within(handbookSection).getByRole("region", { name: "Published" })
    ).toBeInTheDocument();
    expect(
      within(handbookSection).getByRole("region", { name: "To do" })
    ).toHaveTextContent("Handbook task");

    expect(
      within(unassignedSection).getByRole("region", { name: "To do" })
    ).toHaveTextContent("Inbox task");
    expect(screen.queryByRole("combobox", { name: "Board scope" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Status" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "New column" })).toHaveLength(3);

    const sectionLabels = () =>
      Array.from(
        document.querySelectorAll("main section[aria-labelledby^='tasks-board-']")
      ).map((element) => element.getAttribute("aria-labelledby"));
    expect(sectionLabels()).toEqual([
      `tasks-board-${content.id}`,
      `tasks-board-${handbook.id}`,
      "tasks-board-unassigned",
    ]);

    // The sort control orders the project sections when All projects is selected.
    fireEvent.click(
      screen.getByRole("combobox", { name: "Sort projects by" })
    );
    fireEvent.click(await screen.findByRole("option", { name: "Alphabetical" }));
    expect(sectionLabels()).toEqual([
      `tasks-board-${content.id}`,
      `tasks-board-${handbook.id}`,
      "tasks-board-unassigned",
    ]);
    fireEvent.click(
      screen.getByRole("button", { name: "Toggle sort direction" })
    );
    await waitFor(() => {
      expect(sectionLabels()).toEqual([
        `tasks-board-${handbook.id}`,
        `tasks-board-${content.id}`,
        "tasks-board-unassigned",
      ]);
    });

    const chooseProjectFilter = async (optionName: string) => {
      fireEvent.click(screen.getByRole("combobox", { name: "Project" }));
      fireEvent.click(await screen.findByRole("option", { name: optionName }));
    };

    // Focus one project: its board fills the page and status filter uses its columns.
    await chooseProjectFilter("Content");
    expect(
      await screen.findByRole("combobox", { name: "Status" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Content" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Review" })
    ).not.toBeInTheDocument();
    const editingColumn = screen.getByRole("region", { name: "Editing" });
    fireEvent.click(
      within(editingColumn).getByRole("button", {
        name: "Add a card to Editing",
      })
    );
    fireEvent.change(within(editingColumn).getByLabelText("Add a card to Editing"), {
      target: { value: "Draft post" },
    });
    fireEvent.click(
      within(editingColumn).getByRole("button", { name: "Add card" })
    );
    expect(
      await within(screen.getByRole("region", { name: "Editing" })).findByText(
        "Draft post"
      )
    ).toBeInTheDocument();

    // Workspace-scoped board for tasks without a project.
    await chooseProjectFilter("No project");
    expect(await screen.findByText("Inbox task")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New column" }));
    const workspaceDialog = await screen.findByRole("dialog");
    fireEvent.change(within(workspaceDialog).getByLabelText("Column name"), {
      target: { value: "Waiting" },
    });
    fireEvent.click(
      within(workspaceDialog).getByRole("button", { name: "Create" })
    );
    expect(
      await screen.findByRole("region", { name: "Waiting" })
    ).toBeInTheDocument();
    await waitFor(async () => {
      const statuses = await taskStatusesRepository.getByScope(null);
      expect(statuses.ok).toBe(true);
      if (statuses.ok) {
        expect(statuses.data.map((status) => status.name)).toContain("Waiting");
      }
    });

    // Back to all projects: custom columns stay inside their own project section.
    await chooseProjectFilter("Project: All");
    const contentAfter = await screen.findByRole("region", { name: "Content" });
    expect(
      within(contentAfter).getByRole("region", { name: "Editing" })
    ).toHaveTextContent("Draft post");
    expect(
      within(contentAfter).getByRole("region", { name: "In progress" })
    ).not.toHaveTextContent("Draft post");
    expect(
      within(screen.getByRole("region", { name: "No project" })).getByRole(
        "region",
        { name: "Waiting" }
      )
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Handbook" })).getByRole(
        "region",
        { name: "Review" }
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Status" })).not.toBeInTheDocument();
  });

  it("adapts task form statuses to the selected project and remaps on change", async () => {
    const projectRes = await projectsRepository.create({
      name: "Handbook",
      description: "",
      color: "amber",
      icon: "book-open",
      status: "active",
      startDate: "2026-12-01",
      deadline: null,
    });
    if (!projectRes.ok) throw new Error("Project was not created.");
    const project = projectRes.data;
    const review = await taskStatusesRepository.create({
      projectId: project.id,
      name: "Review",
      color: "violet",
      kind: "in_progress",
    });
    if (!review.ok) throw new Error("Status was not created.");

    render(
      <AppProviders>
        <AppShell>
          <TasksShell />
        </AppShell>
      </AppProviders>
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Create task" })
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Title"), {
      target: { value: "Draft handbook intro" },
    });

    // Choosing a project swaps the status list to that project's columns.
    fireEvent.click(
      within(dialog).getByRole("combobox", { name: "Project" })
    );
    fireEvent.click(
      await screen.findByRole("option", { name: "Handbook" })
    );
    fireEvent.click(
      within(dialog).getByRole("combobox", { name: "Status" })
    );
    fireEvent.click(await screen.findByRole("option", { name: "Review" }));

    // Switching back to no project remaps the stage into workspace columns.
    fireEvent.click(
      within(dialog).getByRole("combobox", { name: "Project" })
    );
    fireEvent.click(await screen.findByRole("option", { name: "No project" }));
    expect(
      within(dialog).getByRole("combobox", { name: "Status" })
    ).toHaveTextContent("In progress");

    // Select the project and its custom column again before saving.
    fireEvent.click(
      within(dialog).getByRole("combobox", { name: "Project" })
    );
    fireEvent.click(
      await screen.findByRole("option", { name: "Handbook" })
    );
    fireEvent.click(
      within(dialog).getByRole("combobox", { name: "Status" })
    );
    fireEvent.click(await screen.findByRole("option", { name: "Review" }));
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Create" })
    );

    await waitFor(async () => {
      const all = await tasksRepository.getAll();
      expect(all.ok).toBe(true);
      if (all.ok) {
        const created = all.data.find(
          (task) => task.title === "Draft handbook intro"
        );
        expect(created?.projectId).toBe(project.id);
        expect(created?.status).toBe(review.data.id);
      }
    });
  });

  it("creates a new project on the Projects page", async () => {
    render(
      <AppProviders>
        <AppShell>
          <ProjectsShell />
        </AppShell>
      </AppProviders>
    );

    const createBtn = await screen.findByRole("button", {
      name: "Create project",
    });
    fireEvent.click(createBtn);

    fireEvent.change(await screen.findByLabelText("Project name"), {
      target: { value: "Study Plan" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText("Study Plan")).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
  });
});
