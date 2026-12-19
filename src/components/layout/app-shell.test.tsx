import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout/app-shell";
import { AppProviders } from "@/components/providers/app-providers";
import { SettingsShell } from "@/components/settings/settings-shell";
import { TasksShell } from "@/components/tasks/tasks-shell";
import { resetAllOrbitoData } from "@/lib/storage/backup";
import { PREFERENCES_STORAGE_KEY } from "@/lib/storage/preferences";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";

vi.mock("next/navigation", () => ({
  usePathname: () => "/tasks",
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

describe("Phase 2 Application Shell", () => {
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

  it("renders sidebar navigation and switches locale/direction in Settings", async () => {
    render(
      <AppProviders>
        <AppShell>
          <SettingsShell />
        </AppShell>
      </AppProviders>
    );

    expect(
      await screen.findByRole("heading", { name: "Settings" })
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.dir).toBe("ltr");

    fireEvent.click(screen.getByRole("button", { name: /فارسی \(Persian\)/i }));

    await waitFor(() => {
      expect(document.documentElement.lang).toBe("fa");
      expect(document.documentElement.dir).toBe("rtl");
    });

    expect(
      screen.getByRole("heading", { name: "تنظیمات" })
    ).toBeInTheDocument();

    const saved = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    expect(saved).not.toBeNull();
    expect(JSON.parse(saved as string).locale).toBe("fa");
  });

  it("opens command palette with Ctrl+K and creates a persisted task via Quick Create", async () => {
    render(
      <AppProviders>
        <AppShell>
          <TasksShell />
        </AppShell>
      </AppProviders>
    );

    expect(
      await screen.findByText("No tasks yet")
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });

    const searchBox = await screen.findByPlaceholderText(
      "Search pages, actions, tasks, projects, or notes…"
    );
    expect(searchBox).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("option", { name: /Create task/i })
    );

    const titleInput = await screen.findByLabelText("Task title");
    fireEvent.change(titleInput, { target: { value: "Verify Phase 2 shell" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(
      await screen.findByText("Verify Phase 2 shell")
    ).toBeInTheDocument();
    expect(await screen.findByText("Task created.")).toBeInTheDocument();
  });
});
