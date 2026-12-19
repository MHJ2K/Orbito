"use client";

import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useMemo, useState } from "react";
import { DirectionalIcon } from "@/components/shared/directional-icon";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  getMonthGrid,
  getWeekdayOrder,
  shiftCalendarAnchor,
} from "@/features/calendar/calendar-logic";
import {
  formatLocalizedDate,
  formatLocalizedMonthYear,
  getTodayISODate,
  parseISODate,
} from "@/lib/dates/format";
import {
  formatPickerNumber,
  getDisplayYearAndMonth,
  getMonthFirstDayAnchor,
  getPickerMonthNames,
  getQuickDatePresets,
  isDateDisabled,
  setDisplayYearAndMonth,
} from "@/lib/dates/picker";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils/cn";
import type { ISODateString } from "@/types/domain";

function getPickerAnchorDate(
  value: string,
  min: ISODateString | undefined,
  max: ISODateString | undefined,
  todayISO: ISODateString
): ISODateString {
  if (parseISODate(value)) return value;
  if (min && min > todayISO) return min;
  if (max && max < todayISO) return max;
  return todayISO;
}

export interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (value: ISODateString | "") => void;
  min?: ISODateString;
  max?: ISODateString;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
}

export function DatePicker({
  id,
  value,
  onChange,
  min,
  max,
  placeholder,
  clearable = true,
  disabled = false,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
}: DatePickerProps) {
  const { locale, dictionary: t } = useLocale();
  const pickerCopy = t.dateTimePicker;
  const todayISO = getTodayISODate();

  const [open, setOpen] = useState(false);
  const [monthViewOpen, setMonthViewOpen] = useState(false);
  const [anchorISO, setAnchorISO] = useState<ISODateString>(() =>
    getMonthFirstDayAnchor(
      getPickerAnchorDate(value, min, max, todayISO),
      locale
    )
  );

  const selectedDate = parseISODate(value) ? value : "";

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      const seed = getPickerAnchorDate(selectedDate, min, max, todayISO);
      setAnchorISO(getMonthFirstDayAnchor(seed, locale));
      setMonthViewOpen(false);
    }
  };

  const grid = useMemo(
    () => getMonthGrid(anchorISO, locale, todayISO),
    [anchorISO, locale, todayISO]
  );
  const weekdayOrder = useMemo(() => getWeekdayOrder(locale), [locale]);
  const displayYM = useMemo(
    () => getDisplayYearAndMonth(anchorISO, locale),
    [anchorISO, locale]
  );
  const shortMonths = useMemo(
    () => getPickerMonthNames(locale, true),
    [locale]
  );
  const presets = useMemo(
    () => getQuickDatePresets(todayISO, min, max),
    [todayISO, min, max]
  );

  const selectDate = (isoDate: ISODateString) => {
    if (isDateDisabled(isoDate, min, max)) return;
    onChange(isoDate);
    setOpen(false);
  };

  const clearDate = () => {
    onChange("");
    setOpen(false);
  };

  const presetLabel = (key: "today" | "tomorrow" | "nextWeek") => {
    if (key === "today") return t.common.today;
    if (key === "tomorrow") return pickerCopy.tomorrow;
    return pickerCopy.nextWeek;
  };

  const showClearButton = clearable && Boolean(selectedDate) && !disabled;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <div className={cn("relative flex items-center", className)}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-haspopup="dialog"
            aria-expanded={open}
            className={cn(
              "flex h-10 w-full items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 text-start text-sm shadow-[inset_0_1px_1px_rgba(32,24,16,0.03)] transition-[border-color,box-shadow,background-color] duration-200 hover:border-border-strong focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/15 disabled:cursor-not-allowed disabled:opacity-50",
              showClearButton ? "pe-9" : "pe-3.5",
              open && "border-accent ring-3 ring-accent/15"
            )}
          >
            <CalendarDays
              className={cn(
                "h-4 w-4 shrink-0 transition-colors",
                selectedDate ? "text-accent" : "text-ink-muted"
              )}
              aria-hidden="true"
            />
            <span
              className={cn(
                "min-w-0 flex-1 truncate font-medium",
                selectedDate ? "text-ink" : "text-ink-muted"
              )}
            >
              {selectedDate
                ? formatLocalizedDate(selectedDate, locale, "medium")
                : (placeholder ?? pickerCopy.selectDate)}
            </span>
          </button>
        </PopoverTrigger>

        {showClearButton ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onChange("");
            }}
            aria-label={pickerCopy.clearDate}
            className="absolute end-2 inline-flex h-6 w-6 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <PopoverContent
        align="start"
        className="w-[min(calc(100vw-2rem),19.5rem)] p-3.5"
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-1.5">
            {monthViewOpen ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={pickerCopy.previousYear}
                  onClick={() =>
                    setAnchorISO(
                      setDisplayYearAndMonth(
                        displayYM.year - 1,
                        displayYM.month,
                        locale
                      )
                    )
                  }
                  className="h-8 w-8 rounded-lg"
                >
                  <DirectionalIcon icon={ChevronLeft} className="h-4 w-4" />
                </Button>

                <button
                  type="button"
                  onClick={() => setMonthViewOpen(false)}
                  aria-label={pickerCopy.backToCalendar}
                  className="rounded-lg px-2.5 py-1 font-display text-sm font-semibold tracking-tight text-ink transition-colors hover:bg-surface-subtle"
                >
                  {formatPickerNumber(displayYM.year, locale)}
                </button>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={pickerCopy.nextYear}
                  onClick={() =>
                    setAnchorISO(
                      setDisplayYearAndMonth(
                        displayYM.year + 1,
                        displayYM.month,
                        locale
                      )
                    )
                  }
                  className="h-8 w-8 rounded-lg"
                >
                  <DirectionalIcon icon={ChevronRight} className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={pickerCopy.previousMonth}
                  onClick={() =>
                    setAnchorISO((prev) =>
                      shiftCalendarAnchor(prev, "month", -1, locale)
                    )
                  }
                  className="h-8 w-8 rounded-lg"
                >
                  <DirectionalIcon icon={ChevronLeft} className="h-4 w-4" />
                </Button>

                <button
                  type="button"
                  onClick={() => setMonthViewOpen(true)}
                  aria-label={pickerCopy.chooseMonthYear}
                  className="rounded-lg px-2.5 py-1 font-display text-sm font-semibold tracking-tight text-ink transition-colors hover:bg-surface-subtle"
                >
                  {formatLocalizedMonthYear(anchorISO, locale)}
                </button>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={pickerCopy.nextMonth}
                  onClick={() =>
                    setAnchorISO((prev) =>
                      shiftCalendarAnchor(prev, "month", 1, locale)
                    )
                  }
                  className="h-8 w-8 rounded-lg"
                >
                  <DirectionalIcon icon={ChevronRight} className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>

          {monthViewOpen ? (
            <div className="grid grid-cols-3 gap-1.5">
              {shortMonths.map((monthLabel, index) => {
                const monthNumber = index + 1;
                const active = displayYM.month === monthNumber;
                return (
                  <button
                    key={monthLabel}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setAnchorISO(
                        setDisplayYearAndMonth(
                          displayYM.year,
                          monthNumber,
                          locale
                        )
                      );
                      setMonthViewOpen(false);
                    }}
                    className={cn(
                      "flex h-9 items-center justify-center rounded-xl text-xs font-semibold transition-colors",
                      active
                        ? "bg-inverse text-inverse-ink shadow-card"
                        : "bg-surface-subtle/50 text-ink hover:bg-surface-subtle"
                    )}
                  >
                    {monthLabel}
                  </button>
                );
              })}
            </div>
          ) : (
            <div>
              <div
                className="mb-1.5 grid grid-cols-7 text-center"
                aria-hidden="true"
              >
                {weekdayOrder.map((dayIndex) => (
                  <span
                    key={dayIndex}
                    className="eyebrow py-1 text-[9.5px] text-ink-muted"
                  >
                    {t.pages.tasks.weekdayShort[dayIndex]}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {grid.cells.map((cell) => {
                  const isSelected = cell.isoDate === selectedDate;
                  const cellDisabled = isDateDisabled(cell.isoDate, min, max);

                  return (
                    <button
                      key={cell.isoDate}
                      type="button"
                      disabled={cellDisabled}
                      aria-label={formatLocalizedDate(
                        cell.isoDate,
                        locale,
                        "full"
                      )}
                      aria-pressed={isSelected}
                      aria-current={cell.isToday ? "date" : undefined}
                      onClick={() => selectDate(cell.isoDate)}
                      className={cn(
                        "relative flex h-9 w-full items-center justify-center rounded-xl text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-30",
                        isSelected
                          ? "bg-accent text-accent-foreground shadow-accent"
                          : cell.isToday
                            ? "bg-accent-soft text-accent-soft-text hover:bg-accent-soft/80"
                            : cell.inCurrentMonth
                              ? "text-ink hover:bg-surface-subtle"
                              : "text-ink-muted/65 hover:bg-surface-subtle/70"
                      )}
                    >
                      <span>{formatPickerNumber(cell.dayNumber, locale)}</span>
                      {cell.isToday && !isSelected ? (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-1 h-1 w-1 rounded-full bg-accent"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border/70 pt-2.5">
            <div className="flex flex-wrap items-center gap-1">
              {presets.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  disabled={preset.disabled}
                  onClick={() => selectDate(preset.isoDate)}
                  className={cn(
                    "rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-35",
                    selectedDate === preset.isoDate
                      ? "bg-inverse text-inverse-ink"
                      : "bg-surface-subtle/70 text-ink-secondary hover:bg-surface-subtle hover:text-ink"
                  )}
                >
                  {presetLabel(preset.key)}
                </button>
              ))}
            </div>

            {clearable && selectedDate ? (
              <button
                type="button"
                onClick={clearDate}
                className="rounded-lg px-2 py-1 text-[11px] font-semibold text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger"
              >
                {t.common.clear}
              </button>
            ) : null}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
