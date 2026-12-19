"use client";

import { Clock, X } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatLocalizedTime } from "@/lib/dates/format";
import {
  formatPickerNumber,
  formatTime24,
  getCurrentTime24,
  getMinuteOptions,
  HOURS_12,
  HOURS_24,
  parseTime24,
  to12HourParts,
  to24Hour,
  type TimePeriod,
} from "@/lib/dates/picker";
import { useLocale } from "@/lib/i18n/context";
import { cn } from "@/lib/utils/cn";
import type { TimeString } from "@/types/domain";

export interface TimePickerProps {
  id?: string;
  value: string;
  onChange: (value: TimeString | "") => void;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
}

export function TimePicker({
  id,
  value,
  onChange,
  placeholder,
  clearable = true,
  disabled = false,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
}: TimePickerProps) {
  const { locale, dictionary: t } = useLocale();
  const pickerCopy = t.dateTimePicker;
  const is12Hour = locale === "en";

  const [open, setOpen] = useState(false);
  const [minuteStep, setMinuteStep] = useState<1 | 5>(5);

  const parsed = parseTime24(value);
  const effectiveHour24 = parsed?.hour24 ?? 9;
  const effectiveMinute = parsed?.minute ?? 0;
  const { hour12: effectiveHour12, period: effectivePeriod } =
    to12HourParts(effectiveHour24);

  const minuteOptions = getMinuteOptions(
    minuteStep,
    parsed ? parsed.minute : null
  );

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen && parsed && parsed.minute % 5 !== 0) {
      setMinuteStep(1);
    }
  };

  const commitTime = (hour24: number, minute: number) => {
    onChange(formatTime24(hour24, minute));
  };

  const selectHour12 = (nextHour12: number) => {
    commitTime(to24Hour(nextHour12, effectivePeriod), effectiveMinute);
  };

  const selectPeriod = (nextPeriod: TimePeriod) => {
    commitTime(to24Hour(effectiveHour12, nextPeriod), effectiveMinute);
  };

  const selectHour24 = (nextHour24: number) => {
    commitTime(nextHour24, effectiveMinute);
  };

  const selectMinute = (nextMinute: number) => {
    commitTime(effectiveHour24, nextMinute);
  };

  const handleOptionGridKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
    columns: number
  ) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) return;

    const options = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        '[role="option"]'
      )
    );
    const currentIndex = options.indexOf(target);
    if (currentIndex < 0) return;

    const isRtl = locale === "fa";
    let nextIndex: number;
    switch (event.key) {
      case "ArrowRight":
        nextIndex = currentIndex + (isRtl ? -1 : 1);
        break;
      case "ArrowLeft":
        nextIndex = currentIndex + (isRtl ? 1 : -1);
        break;
      case "ArrowDown":
        nextIndex = currentIndex + columns;
        break;
      case "ArrowUp":
        nextIndex = currentIndex - columns;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = options.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const boundedIndex = Math.min(
      options.length - 1,
      Math.max(0, nextIndex)
    );
    options[boundedIndex]?.focus();
  };

  const showClearButton = clearable && Boolean(parsed) && !disabled;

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
            <Clock
              className={cn(
                "h-4 w-4 shrink-0 transition-colors",
                parsed ? "text-accent" : "text-ink-muted"
              )}
              aria-hidden="true"
            />
            <span
              className={cn(
                "min-w-0 flex-1 truncate font-medium tabular-nums",
                parsed ? "text-ink" : "text-ink-muted"
              )}
            >
              {parsed
                ? formatLocalizedTime(value, locale)
                : (placeholder ?? pickerCopy.selectTime)}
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
            aria-label={pickerCopy.clearTime}
            className="absolute end-2 inline-flex h-6 w-6 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <PopoverContent
        align="start"
        className={cn(
          "p-3.5",
          is12Hour
            ? "w-[min(calc(100vw-2rem),19rem)]"
            : "w-[min(calc(100vw-2rem),17.5rem)]"
        )}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-2.5">
            <span className="font-display text-lg font-semibold tabular-nums tracking-tight text-ink">
              {parsed
                ? formatLocalizedTime(value, locale)
                : formatLocalizedTime(
                    formatTime24(effectiveHour24, effectiveMinute),
                    locale
                  )}
            </span>

            {is12Hour ? (
              <div
                role="group"
                aria-label={pickerCopy.periodLabel}
                className="grid grid-cols-2 gap-1 rounded-xl border border-border/80 bg-surface-subtle p-0.5"
              >
                {(["AM", "PM"] as const).map((period) => {
                  const active = parsed !== null && effectivePeriod === period;
                  const previewActive =
                    parsed === null && effectivePeriod === period;
                  return (
                    <button
                      key={period}
                      type="button"
                      aria-pressed={effectivePeriod === period}
                      onClick={() => selectPeriod(period)}
                      className={cn(
                        "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                        active || previewActive
                          ? "bg-inverse text-inverse-ink shadow-card"
                          : "text-ink-secondary hover:text-ink"
                      )}
                    >
                      {period === "AM" ? pickerCopy.am : pickerCopy.pm}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="rounded-lg bg-surface-subtle px-2 py-1 text-[10.5px] font-semibold text-ink-muted">
                {pickerCopy.hourFormat24}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1.5">
              <span className="eyebrow block px-1 text-[9.5px]">
                {pickerCopy.hourLabel}
              </span>
              <div
                role="listbox"
                aria-label={pickerCopy.hourLabel}
                onKeyDown={(event) => handleOptionGridKeyDown(event, 3)}
                className="grid max-h-52 grid-cols-3 gap-1 overflow-y-auto rounded-xl border border-border/60 bg-surface-subtle/35 p-1.5"
              >
                {is12Hour
                  ? HOURS_12.map((hour) => {
                      const active =
                        parsed !== null && effectiveHour12 === hour;
                      return (
                        <button
                          key={hour}
                          type="button"
                          role="option"
                          aria-selected={active}
                          tabIndex={
                            active ||
                            (parsed === null && effectiveHour12 === hour)
                              ? 0
                              : -1
                          }
                          onClick={() => selectHour12(hour)}
                          className={cn(
                            "flex h-8 items-center justify-center rounded-lg text-xs font-semibold tabular-nums transition-colors",
                            active
                              ? "bg-accent text-accent-foreground shadow-accent"
                              : "text-ink hover:bg-surface"
                          )}
                        >
                          {formatPickerNumber(hour, locale)}
                        </button>
                      );
                    })
                  : HOURS_24.map((hour) => {
                      const active =
                        parsed !== null && effectiveHour24 === hour;
                      return (
                        <button
                          key={hour}
                          type="button"
                          role="option"
                          aria-selected={active}
                          tabIndex={
                            active ||
                            (parsed === null && effectiveHour24 === hour)
                              ? 0
                              : -1
                          }
                          onClick={() => selectHour24(hour)}
                          className={cn(
                            "flex h-8 items-center justify-center rounded-lg text-xs font-semibold tabular-nums transition-colors",
                            active
                              ? "bg-accent text-accent-foreground shadow-accent"
                              : "text-ink hover:bg-surface"
                          )}
                        >
                          {formatPickerNumber(hour, locale, 2)}
                        </button>
                      );
                    })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1 px-1">
                <span className="eyebrow text-[9.5px]">
                  {pickerCopy.minuteLabel}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setMinuteStep((prev) => (prev === 5 ? 1 : 5))
                  }
                  className="text-[10px] font-semibold text-accent hover:underline"
                >
                  {minuteStep === 5
                    ? pickerCopy.allMinutes
                    : pickerCopy.stepFiveMinutes}
                </button>
              </div>
              <div
                role="listbox"
                aria-label={pickerCopy.minuteLabel}
                onKeyDown={(event) => handleOptionGridKeyDown(event, 3)}
                className="grid max-h-52 grid-cols-3 gap-1 overflow-y-auto rounded-xl border border-border/60 bg-surface-subtle/35 p-1.5"
              >
                {minuteOptions.map((minute) => {
                  const active = parsed !== null && effectiveMinute === minute;
                  return (
                    <button
                      key={minute}
                      type="button"
                      role="option"
                      aria-selected={active}
                      tabIndex={
                        active ||
                        (parsed === null && effectiveMinute === minute)
                          ? 0
                          : -1
                      }
                      onClick={() => selectMinute(minute)}
                      className={cn(
                        "flex h-8 items-center justify-center rounded-lg text-xs font-semibold tabular-nums transition-colors",
                        active
                          ? "bg-accent text-accent-foreground shadow-accent"
                          : "text-ink hover:bg-surface"
                      )}
                    >
                      {formatPickerNumber(minute, locale, 2)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-2.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onChange(getCurrentTime24())}
                className="rounded-lg bg-surface-subtle/70 px-2.5 py-1 text-[11px] font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
              >
                {pickerCopy.now}
              </button>
              {clearable && parsed ? (
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                  className="rounded-lg px-2 py-1 text-[11px] font-semibold text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger"
                >
                  {t.common.clear}
                </button>
              ) : null}
            </div>

            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (!parsed) {
                  commitTime(effectiveHour24, effectiveMinute);
                }
                setOpen(false);
              }}
              className="h-7 rounded-lg px-3 text-xs"
            >
              {pickerCopy.done}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
