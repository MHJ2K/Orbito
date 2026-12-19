"use client";

import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { TimePicker } from "@/components/ui/time-picker";
import { parseISODate } from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { ACCENT_COLORS, ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import type {
  AccentColor,
  CalendarEvent,
  ISODateString,
  TimeString,
} from "@/types/domain";

export interface CalendarEventFormValues {
  title: string;
  description: string;
  allDay: boolean;
  startDate: ISODateString;
  endDate: ISODateString;
  startTime: TimeString | null;
  endTime: TimeString | null;
  color: AccentColor;
}

export interface CalendarEventFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: CalendarEvent | null;
  defaultDate: ISODateString;
  onSubmit: (values: CalendarEventFormValues) => Promise<void>;
  onRequestDelete?: (event: CalendarEvent) => void;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function CalendarEventFormBody({
  event,
  defaultDate,
  onCancel,
  onSubmit,
  onRequestDelete,
}: {
  event: CalendarEvent | null;
  defaultDate: ISODateString;
  onCancel: () => void;
  onSubmit: (values: CalendarEventFormValues) => Promise<void>;
  onRequestDelete?: (event: CalendarEvent) => void;
}) {
  const { dictionary: t } = useLocale();
  const copy = t.pages.calendar.eventForm;

  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const [startDate, setStartDate] = useState(
    event?.startDate ?? defaultDate
  );
  const [endDate, setEndDate] = useState(event?.endDate ?? defaultDate);
  const [startTime, setStartTime] = useState(
    event?.startTime ?? "09:00"
  );
  const [endTime, setEndTime] = useState(event?.endTime ?? "10:00");
  const [color, setColor] = useState<AccentColor>(event?.color ?? "indigo");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleStartDateChange = (nextStartDate: string) => {
    setStartDate(nextStartDate);
    if (
      nextStartDate &&
      (endDate === startDate || endDate < nextStartDate)
    ) {
      setEndDate(nextStartDate);
    }
  };

  const handleAllDayChange = (checked: boolean) => {
    setAllDay(checked);
    if (!checked) {
      if (!TIME_PATTERN.test(startTime)) setStartTime("09:00");
      if (!TIME_PATTERN.test(endTime)) setEndTime("10:00");
    }
  };

  const handleSubmit = async (submitEvent: FormEvent) => {
    submitEvent.preventDefault();
    if (saving) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg(copy.titleRequired);
      return;
    }

    if (
      !startDate ||
      !endDate ||
      !parseISODate(startDate) ||
      !parseISODate(endDate)
    ) {
      setErrorMsg(copy.dateRequired);
      return;
    }

    if (endDate < startDate) {
      setErrorMsg(copy.invalidDateRange);
      return;
    }

    let normalizedStartTime: TimeString | null = null;
    let normalizedEndTime: TimeString | null = null;
    if (!allDay) {
      if (!TIME_PATTERN.test(startTime) || !TIME_PATTERN.test(endTime)) {
        setErrorMsg(copy.invalidStartTime);
        return;
      }
      if (startDate === endDate && endTime <= startTime) {
        setErrorMsg(copy.invalidTimeRange);
        return;
      }
      normalizedStartTime = startTime;
      normalizedEndTime = endTime;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSubmit({
        title: trimmedTitle,
        description: description.trim(),
        allDay,
        startDate,
        endDate,
        startTime: normalizedStartTime,
        endTime: normalizedEndTime,
        color,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="calendar-form-title">{copy.titleLabel}</Label>
        <Input
          id="calendar-form-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={copy.titlePlaceholder}
          maxLength={200}
          autoFocus
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="calendar-form-details">{copy.detailsLabel}</Label>
        <Textarea
          id="calendar-form-details"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={copy.detailsPlaceholder}
          maxLength={3000}
          className="min-h-20"
        />
      </div>

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-surface-subtle/50 px-3.5 py-3">
        <Label
          htmlFor="calendar-form-allday"
          className="cursor-pointer text-sm font-medium"
        >
          {copy.allDayLabel}
        </Label>
        <Switch
          id="calendar-form-allday"
          checked={allDay}
          onCheckedChange={handleAllDayChange}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="calendar-form-start-date">
            {copy.startDateLabel}
          </Label>
          <DatePicker
            id="calendar-form-start-date"
            value={startDate}
            onChange={handleStartDateChange}
            clearable={false}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="calendar-form-end-date">{copy.endDateLabel}</Label>
          <DatePicker
            id="calendar-form-end-date"
            min={startDate || undefined}
            value={endDate}
            onChange={setEndDate}
            clearable={false}
          />
        </div>
      </div>

      {!allDay ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="calendar-form-start-time">
              {copy.startTimeLabel}
            </Label>
            <TimePicker
              id="calendar-form-start-time"
              value={startTime}
              onChange={setStartTime}
              clearable={false}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="calendar-form-end-time">
              {copy.endTimeLabel}
            </Label>
            <TimePicker
              id="calendar-form-end-time"
              value={endTime}
              onChange={setEndTime}
              clearable={false}
            />
          </div>
        </div>
      ) : null}

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label id="calendar-form-color-label">{copy.colorLabel}</Label>
          <span className="text-xs text-ink-secondary">
            {t.colorNames[color]}
          </span>
        </div>
        <div
          role="group"
          aria-labelledby="calendar-form-color-label"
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
                "flex h-8 w-8 items-center justify-center rounded-full border transition-colors",
                color === accent
                  ? "border-ink ring-2 ring-accent ring-offset-1 ring-offset-surface"
                  : "border-border hover:bg-surface-subtle"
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

      {errorMsg ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {errorMsg}
        </p>
      ) : null}

      <DialogFooter className={event ? "sm:justify-between" : undefined}>
        {event && onRequestDelete ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => onRequestDelete(event)}
            disabled={saving}
            className="text-danger hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.deleteAction}</span>
          </Button>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={saving}
          >
            {t.common.cancel}
          </Button>
          <Button type="submit" disabled={saving}>
            {event ? t.common.save : t.common.create}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}

export function CalendarEventFormDialog({
  open,
  onOpenChange,
  event,
  defaultDate,
  onSubmit,
  onRequestDelete,
}: CalendarEventFormDialogProps) {
  const { dictionary: t } = useLocale();
  const copy = t.pages.calendar.eventForm;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {event ? copy.editTitle : copy.createTitle}
          </DialogTitle>
          <DialogDescription>
            {event ? copy.editDescription : copy.createDescription}
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <CalendarEventFormBody
            key={event?.id ?? `new-${defaultDate}`}
            event={event}
            defaultDate={defaultDate}
            onCancel={() => onOpenChange(false)}
            onSubmit={onSubmit}
            onRequestDelete={onRequestDelete}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
