"use client";

import { useState, type FormEvent } from "react";
import { HabitIconView } from "@/components/habits/habit-icon-view";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getWeekdayOrder } from "@/features/calendar/calendar-logic";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/formatters";
import { ACCENT_COLORS, ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import {
  HABIT_ICON_KEYS,
  isHabitIconKey,
} from "@/lib/utils/habit-icons";
import type {
  AccentColor,
  Habit,
  HabitFrequency,
  Locale,
} from "@/types/domain";

export interface HabitFormValues {
  name: string;
  description: string;
  icon: string;
  color: AccentColor;
  frequency: HabitFrequency;
}

export interface HabitFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habit: Habit | null;
  onSubmit: (values: HabitFormValues) => Promise<void>;
}

/** 2026-01-04 is a Sunday, so adding the JS weekday index yields a deterministic probe date. */
function getWeekdayLongName(dayIndex: number, locale: Locale): string {
  const probeDate = new Date(2026, 0, 4 + dayIndex, 12, 0, 0, 0);
  return new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-US", {
    weekday: "long",
  }).format(probeDate);
}

function HabitFormBody({
  habit,
  onCancel,
  onSubmit,
}: {
  habit: Habit | null;
  onCancel: () => void;
  onSubmit: (values: HabitFormValues) => Promise<void>;
}) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.habits;
  const formCopy = copy.form;

  const [name, setName] = useState(habit?.name ?? "");
  const [description, setDescription] = useState(habit?.description ?? "");
  const [icon, setIcon] = useState(habit?.icon ?? "target");
  const [color, setColor] = useState<AccentColor>(habit?.color ?? "indigo");
  const [frequencyType, setFrequencyType] = useState<HabitFrequency["type"]>(
    habit?.frequency.type ?? "daily"
  );
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>(() => {
    if (habit?.frequency.type === "weekdays") {
      return Array.from(new Set(habit.frequency.weekdays)).sort(
        (a, b) => a - b
      );
    }
    return [1, 3, 5];
  });
  const [weeklyTarget, setWeeklyTarget] = useState<string>(() => {
    if (habit?.frequency.type === "weekly_target") {
      return String(habit.frequency.targetPerWeek);
    }
    return "3";
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedIconLabel = isHabitIconKey(icon)
    ? copy.iconNames[icon]
    : copy.iconNames.target;

  const frequencyOptions: Array<{
    value: HabitFrequency["type"];
    label: string;
  }> = [
    { value: "daily", label: formCopy.frequencyDailyOption },
    { value: "weekdays", label: formCopy.frequencyWeekdaysOption },
    { value: "weekly_target", label: formCopy.frequencyWeeklyOption },
  ];

  const toggleWeekday = (dayIndex: number) => {
    setSelectedWeekdays((previous) =>
      previous.includes(dayIndex)
        ? previous.filter((day) => day !== dayIndex)
        : [...previous, dayIndex].sort((a, b) => a - b)
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg(formCopy.nameRequired);
      return;
    }

    let frequency: HabitFrequency;
    if (frequencyType === "daily") {
      frequency = { type: "daily" };
    } else if (frequencyType === "weekdays") {
      const weekdays = Array.from(new Set(selectedWeekdays)).sort(
        (a, b) => a - b
      );
      if (weekdays.length === 0) {
        setErrorMsg(formCopy.weekdaysRequired);
        return;
      }
      frequency = { type: "weekdays", weekdays };
    } else {
      const parsedTarget = Number(weeklyTarget);
      if (
        weeklyTarget.trim().length === 0 ||
        !Number.isInteger(parsedTarget) ||
        parsedTarget < 1 ||
        parsedTarget > 7
      ) {
        setErrorMsg(formCopy.weeklyTargetInvalid);
        return;
      }
      frequency = { type: "weekly_target", targetPerWeek: parsedTarget };
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSubmit({
        name: trimmedName,
        description: description.trim(),
        icon,
        color,
        frequency,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="habit-form-name">{formCopy.nameLabel}</Label>
        <Input
          id="habit-form-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={formCopy.namePlaceholder}
          maxLength={160}
          autoFocus
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="habit-form-description">
          {formCopy.descriptionLabel}
        </Label>
        <Textarea
          id="habit-form-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder={formCopy.descriptionPlaceholder}
          maxLength={1000}
          className="min-h-20"
        />
      </div>

      <div className="space-y-2">
        <Label id="habit-form-frequency-label">
          {formCopy.frequencyLabel}
        </Label>
        <div
          role="group"
          aria-labelledby="habit-form-frequency-label"
          className="grid grid-cols-1 gap-1.5 sm:grid-cols-3"
        >
          {frequencyOptions.map((option) => {
            const selected = frequencyType === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => setFrequencyType(option.value)}
                className={cn(
                  "flex h-9 items-center justify-center rounded-lg border px-2 text-xs font-medium transition-colors",
                  selected
                    ? "border-accent bg-accent-soft text-accent-soft-text"
                    : "border-border bg-surface text-ink-secondary hover:bg-surface-subtle"
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {frequencyType === "weekdays" ? (
        <div className="space-y-2">
          <Label id="habit-form-weekdays-label">
            {formCopy.weekdaysLabel}
          </Label>
          <div
            role="group"
            aria-labelledby="habit-form-weekdays-label"
            className="grid grid-cols-7 gap-1.5"
          >
            {getWeekdayOrder(locale).map((dayIndex) => {
              const selected = selectedWeekdays.includes(dayIndex);
              return (
                <button
                  key={dayIndex}
                  type="button"
                  aria-label={formatMessage(formCopy.weekdayAria, {
                    weekday: getWeekdayLongName(dayIndex, locale),
                  })}
                  aria-pressed={selected}
                  onClick={() => toggleWeekday(dayIndex)}
                  className={cn(
                    "flex h-9 items-center justify-center rounded-lg border px-1 text-[11px] font-medium transition-colors",
                    selected
                      ? "border-accent bg-accent-soft text-accent-soft-text"
                      : "border-border bg-surface text-ink-secondary hover:bg-surface-subtle"
                  )}
                >
                  <span aria-hidden="true">
                    {t.pages.tasks.weekdayShort[dayIndex] ?? dayIndex}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {frequencyType === "weekly_target" ? (
        <div className="space-y-1.5">
          <Label htmlFor="habit-form-weekly-target">
            {formCopy.weeklyTargetLabel}
          </Label>
          <div className="flex items-center gap-2">
            <Input
              id="habit-form-weekly-target"
              type="number"
              inputMode="numeric"
              dir="ltr"
              min={1}
              max={7}
              step={1}
              value={weeklyTarget}
              onChange={(event) => setWeeklyTarget(event.target.value)}
              aria-describedby="habit-form-weekly-target-hint"
              className="w-24"
            />
            <span className="text-xs text-ink-secondary">
              {formCopy.weeklyTargetUnit}
            </span>
          </div>
          <p
            id="habit-form-weekly-target-hint"
            className="text-[11px] leading-relaxed text-ink-muted"
          >
            {formCopy.weeklyTargetHint}
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label id="habit-form-icon-label">{formCopy.iconLabel}</Label>
            <span className="text-xs text-ink-secondary">
              {selectedIconLabel}
            </span>
          </div>
          <div
            role="group"
            aria-labelledby="habit-form-icon-label"
            className="flex flex-wrap gap-1.5"
          >
            {HABIT_ICON_KEYS.map((key) => {
              const selected = icon === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={copy.iconNames[key]}
                  aria-pressed={selected}
                  onClick={() => setIcon(key)}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg border transition-colors",
                    selected
                      ? "border-accent bg-accent-soft text-accent-soft-text"
                      : "border-border bg-surface-subtle text-ink-secondary hover:bg-surface-hover"
                  )}
                >
                  <HabitIconView iconKey={key} className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label id="habit-form-color-label">{formCopy.colorLabel}</Label>
            <span className="text-xs text-ink-secondary">
              {t.colorNames[color]}
            </span>
          </div>
          <div
            role="group"
            aria-labelledby="habit-form-color-label"
            className="flex flex-wrap gap-2"
          >
            {ACCENT_COLORS.map((accent) => (
              <button
                key={accent}
                type="button"
                aria-label={t.colorNames[accent]}
                aria-pressed={color === accent}
                onClick={() => setColor(accent)}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full border transition-transform",
                  color === accent
                    ? "border-ink ring-2 ring-accent ring-offset-1 ring-offset-surface"
                    : "border-border hover:scale-105"
                )}
              >
                <span
                  className={cn(
                    "h-5 w-5 rounded-full",
                    ACCENT_COLOR_STYLES[accent].dot
                  )}
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {errorMsg ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {errorMsg}
        </p>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={saving}
        >
          {t.common.cancel}
        </Button>
        <Button type="submit" disabled={saving}>
          {habit ? t.common.save : t.common.create}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function HabitFormDialog({
  open,
  onOpenChange,
  habit,
  onSubmit,
}: HabitFormDialogProps) {
  const { dictionary: t } = useLocale();
  const copy = t.pages.habits;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {habit ? copy.editHabit : copy.newHabit}
          </DialogTitle>
          <DialogDescription>
            {habit ? copy.editDescription : copy.createDescription}
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <HabitFormBody
            key={habit?.id ?? "new"}
            habit={habit}
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
