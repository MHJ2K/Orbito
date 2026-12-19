import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/components/providers/app-providers";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_STORAGE_KEY,
} from "@/lib/storage/preferences";

describe("DatePicker and TimePicker components", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
  });

  afterEach(() => {
    cleanup();
  });

  it("picks Gregorian dates in English and Jalali dates in Persian", async () => {
    const onEnChange = vi.fn();
    const { unmount } = render(
      <AppProviders>
        <DatePicker
          aria-label="Due date"
          value="2026-12-19"
          onChange={onEnChange}
        />
      </AppProviders>
    );

    const enTrigger = screen.getByRole("button", { name: "Due date" });
    expect(enTrigger).toHaveTextContent("Dec 19, 2026");

    fireEvent.click(enTrigger);
    const monthButton = await screen.findByRole("button", {
      name: "Choose month and year",
    });
    expect(monthButton).toHaveTextContent("December 2026");

    // Pick Dec 25, 2026.
    fireEvent.click(
      screen.getByRole("button", { name: "Friday, December 25, 2026" })
    );
    expect(onEnChange).toHaveBeenCalledWith("2026-12-25");
    unmount();

    // Persian mode renders Jalali month, Saturday-first weekdays, and Persian digits.
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ ...DEFAULT_PREFERENCES, locale: "fa" })
    );
    const onFaChange = vi.fn();
    render(
      <AppProviders>
        <DatePicker
          aria-label="تاریخ"
          value="2026-12-19"
          onChange={onFaChange}
        />
      </AppProviders>
    );

    const faTrigger = await screen.findByRole("button", { name: "تاریخ" });
    expect(faTrigger).toHaveTextContent("آذر");
    fireEvent.click(faTrigger);
    const faMonthButton = await screen.findByRole("button", {
      name: "انتخاب ماه و سال",
    });
    expect(faMonthButton).toHaveTextContent("آذر ۱۴۰۵");

    // Switch to month/year selector and pick Dey (month 10), then day 1 (2026-12-22).
    fireEvent.click(faMonthButton);
    fireEvent.click(screen.getByRole("button", { name: "دی" }));
    const deyDays = screen.getAllByRole("button", { name: /دی ۱۴۰۵/ });
    const firstOfDey = deyDays.find((button) => button.textContent === "۱");
    expect(firstOfDey).toBeDefined();
    fireEvent.click(firstOfDey!);
    expect(onFaChange).toHaveBeenCalledWith("2026-12-22");
  });

  it("picks 12-hour AM/PM time in English and 24-hour time in Persian", async () => {
    const onEnTime = vi.fn();
    const { unmount } = render(
      <AppProviders>
        <TimePicker
          aria-label="Start time"
          value="14:30"
          onChange={onEnTime}
        />
      </AppProviders>
    );

    const enTrigger = screen.getByRole("button", { name: "Start time" });
    expect(enTrigger).toHaveTextContent("2:30 PM");

    fireEvent.click(enTrigger);
    const hourList = await screen.findByRole("listbox", { name: "Hour" });
    expect(
      within(hourList).queryByRole("option", { name: "14" })
    ).not.toBeInTheDocument();
    fireEvent.click(within(hourList).getByRole("option", { name: "4" }));
    expect(onEnTime).toHaveBeenLastCalledWith("16:30");

    fireEvent.click(screen.getByRole("button", { name: "AM" }));
    expect(onEnTime).toHaveBeenLastCalledWith("02:30");
    unmount();

    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ ...DEFAULT_PREFERENCES, locale: "fa" })
    );
    const onFaTime = vi.fn();
    render(
      <AppProviders>
        <TimePicker
          aria-label="ساعت شروع"
          value="14:30"
          onChange={onFaTime}
        />
      </AppProviders>
    );

    const faTrigger = await screen.findByRole("button", { name: "ساعت شروع" });
    expect(faTrigger).toHaveTextContent("۱۴:۳۰");

    fireEvent.click(faTrigger);
    expect(screen.queryByRole("button", { name: "ق.ظ" })).not.toBeInTheDocument();
    expect(screen.getByText("۲۴ ساعته")).toBeInTheDocument();
    expect(screen.queryByText("۲۴h")).not.toBeInTheDocument();
    const faHourList = await screen.findByRole("listbox", { name: "ساعت" });
    fireEvent.click(within(faHourList).getByRole("option", { name: "۲۱" }));
    expect(onFaTime).toHaveBeenLastCalledWith("21:30");
  });

  it("clears optional dates and times", async () => {
    const onDateChange = vi.fn();
    const dateView = render(
      <AppProviders>
        <DatePicker
          aria-label="Due date"
          value="2026-12-19"
          onChange={onDateChange}
        />
      </AppProviders>
    );
    fireEvent.click(screen.getByRole("button", { name: "Clear date" }));
    expect(onDateChange).toHaveBeenCalledWith("");
    dateView.unmount();

    const onTimeChange = vi.fn();
    render(
      <AppProviders>
        <TimePicker
          aria-label="Start time"
          value="14:30"
          onChange={onTimeChange}
        />
      </AppProviders>
    );
    fireEvent.click(screen.getByRole("button", { name: "Clear time" }));
    expect(onTimeChange).toHaveBeenCalledWith("");
  });

  it("supports arrow-key navigation and roving focus in the time grid", async () => {
    const onTimeChange = vi.fn();
    render(
      <AppProviders>
        <TimePicker
          aria-label="Start time"
          value="14:30"
          onChange={onTimeChange}
        />
      </AppProviders>
    );

    fireEvent.click(screen.getByRole("button", { name: "Start time" }));
    const hourList = await screen.findByRole("listbox", { name: "Hour" });
    const selectedHour = within(hourList).getByRole("option", { name: "2" });
    const nextHour = within(hourList).getByRole("option", { name: "3" });
    expect(selectedHour).toHaveAttribute("tabindex", "0");
    expect(nextHour).toHaveAttribute("tabindex", "-1");

    selectedHour.focus();
    fireEvent.keyDown(selectedHour, { key: "ArrowRight" });
    expect(nextHour).toHaveFocus();
    fireEvent.click(nextHour);
    expect(onTimeChange).toHaveBeenLastCalledWith("15:30");
  });
});
