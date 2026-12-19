"use client";

import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  List,
  Plus,
  RotateCcw,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CalendarAgendaView } from "@/components/calendar/calendar-agenda-view";
import { CalendarDayView } from "@/components/calendar/calendar-day-view";
import {
  CalendarEventFormDialog,
  type CalendarEventFormValues,
} from "@/components/calendar/calendar-event-form-dialog";
import { CalendarMonthView } from "@/components/calendar/calendar-month-view";
import { CalendarWeekView } from "@/components/calendar/calendar-week-view";
import { PageHeader } from "@/components/layout/page-header";
import { DirectionalIcon } from "@/components/shared/directional-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  eventOverlapsRange,
  getCalendarPeriodRange,
  shiftCalendarAnchor,
  type CalendarViewMode,
} from "@/features/calendar/calendar-logic";
import {
  buildStatusMap,
  getDoneStatusId,
  getReopenStatusId,
  getStatusKind,
  isTaskDone,
} from "@/features/tasks/task-status-logic";
import { changeTaskStatus } from "@/features/tasks/task-operations";
import {
  formatLocalizedDate,
  formatLocalizedMonthYear,
  getTodayISODate,
} from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/formatters";
import { calendarRepository } from "@/lib/storage/repositories/calendar";
import { taskStatusesRepository } from "@/lib/storage/repositories/task-statuses";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";
import type {
  CalendarEvent,
  ISODateString,
  Task,
  TaskStatus,
} from "@/types/domain";

async function loadCalendarData(): Promise<{
  tasks: Task[];
  events: CalendarEvent[];
  statuses: TaskStatus[];
} | null> {
  const [tasksRes, eventsRes, statusesRes] = await Promise.all([
    tasksRepository.getAll(),
    calendarRepository.getAll(),
    taskStatusesRepository.getAll(),
  ]);

  if (!tasksRes.ok || !eventsRes.ok || !statusesRes.ok) {
    return null;
  }

  return {
    tasks: tasksRes.data,
    events: eventsRes.data,
    statuses: statusesRes.data,
  };
}

export function CalendarShell() {
  const { locale, dictionary: t } = useLocale();
  const dataVersion = useUIStore((state) => state.dataVersion);
  const bumpDataVersion = useUIStore((state) => state.bumpDataVersion);
  const showToast = useToastStore((state) => state.showToast);

  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [anchorISO, setAnchorISO] = useState<ISODateString>(() =>
    getTodayISODate()
  );
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [statuses, setStatuses] = useState<TaskStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CalendarEvent | null>(null);
  const [deleting, setDeleting] = useState(false);

  const copy = t.pages.calendar;
  const formCopy = copy.eventForm;

  useEffect(() => {
    let cancelled = false;

    void loadCalendarData()
      .then((result) => {
        if (cancelled) return;
        if (!result) {
          setErrorMsg(t.storage.errorGeneric);
          setLoading(false);
          return;
        }
        setTasks(result.tasks);
        setEvents(result.events);
        setStatuses(result.statuses);
        setErrorMsg(null);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setErrorMsg(t.storage.errorUnavailable);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    dataVersion,
    reloadToken,
    t.storage.errorGeneric,
    t.storage.errorUnavailable,
  ]);

  const todayISO = getTodayISODate();
  const statusMap = useMemo(() => buildStatusMap(statuses), [statuses]);
  const doneTaskIds = useMemo(() => {
    const ids = new Set<string>();
    for (const task of tasks) {
      if (isTaskDone(task, statusMap)) ids.add(task.id);
    }
    return ids;
  }, [tasks, statusMap]);

  const periodHeading = useMemo(() => {
    if (viewMode === "month") {
      return formatLocalizedMonthYear(anchorISO, locale);
    }
    if (viewMode === "day") {
      return formatLocalizedDate(anchorISO, locale, "full");
    }
    const range = getCalendarPeriodRange(anchorISO, viewMode, locale);
    return `${formatLocalizedDate(range.startISO, locale, "medium")} – ${formatLocalizedDate(range.endISO, locale, "medium")}`;
  }, [anchorISO, viewMode, locale]);

  const handleRetry = () => {
    setLoading(true);
    setErrorMsg(null);
    setReloadToken((value) => value + 1);
  };

  const handleOpenCreate = () => {
    setEditingEvent(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (event: CalendarEvent) => {
    setEditingEvent(event);
    setFormOpen(true);
  };

  const handleRequestDelete = (event: CalendarEvent) => {
    setEditingEvent(null);
    setFormOpen(false);
    setDeleteTarget(event);
  };

  const ensureEventVisible = (event: CalendarEvent) => {
    const range = getCalendarPeriodRange(anchorISO, viewMode, locale);
    if (!eventOverlapsRange(event, range.startISO, range.endISO)) {
      setAnchorISO(event.startDate);
    }
  };

  const handleEventSubmit = async (values: CalendarEventFormValues) => {
    if (editingEvent) {
      const result = await calendarRepository.update(
        editingEvent.id,
        values
      );
      if (!result.ok) {
        showToast({ title: t.storage.errorGeneric, variant: "danger" });
        return;
      }
      ensureEventVisible(result.data);
      showToast({ title: formCopy.updatedToast, variant: "success" });
    } else {
      const result = await calendarRepository.create(values);
      if (!result.ok) {
        showToast({ title: t.storage.errorGeneric, variant: "danger" });
        return;
      }
      ensureEventVisible(result.data);
      showToast({ title: formCopy.createdToast, variant: "success" });
    }

    setFormOpen(false);
    setEditingEvent(null);
    bumpDataVersion();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const snapshot = deleteTarget;
    setDeleting(true);
    const result = await calendarRepository.delete(snapshot.id);
    setDeleting(false);
    setDeleteTarget(null);

    if (!result.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }

    showToast({
      title: formCopy.deletedToast,
      action: {
        label: t.common.undo,
        onClick: () => {
          void calendarRepository.restore(snapshot).then((restored) => {
            if (!restored.ok) {
              showToast({
                title: t.storage.errorGeneric,
                variant: "danger",
              });
              return;
            }
            showToast({
              title: formCopy.restoredToast,
              variant: "success",
            });
            bumpDataVersion();
          });
        },
      },
    });
    bumpDataVersion();
  };

  const handleToggleTask = async (task: Task) => {
    const nextStatusId = isTaskDone(task, statusMap)
      ? getReopenStatusId(statuses, task.projectId)
      : getDoneStatusId(statuses, task.projectId);
    const result = await changeTaskStatus(task, nextStatusId, {
      statuses,
      statusMap,
    });
    if (!result.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }

    if (getStatusKind(nextStatusId, statusMap) === "done") {
      showToast({
        title: result.spawnedRecurring
          ? t.pages.tasks.recurringNextToast
          : t.pages.tasks.completedToast,
        variant: "success",
      });
    }
    bumpDataVersion();
  };

  const handleOpenDay = (dateISO: ISODateString) => {
    setAnchorISO(dateISO);
    setViewMode("day");
  };

  const handleToggleTaskSync = (task: Task) => {
    void handleToggleTask(task);
  };

  const handleSelectView = (value: string) => {
    setViewMode(value as CalendarViewMode);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={copy.title}
        description={copy.subtitle}
        actions={
          <>
            <Badge
              variant="neutral"
              className="h-10 rounded-full border-border bg-surface px-3.5 text-xs font-semibold text-ink-secondary shadow-card"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-accent"
              />
              {copy.activeCalendarSystem}:{" "}
              {locale === "fa" ? t.locale.jalali : t.locale.gregorian}
            </Badge>
            <Button onClick={handleOpenCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{copy.newEvent}</span>
            </Button>
          </>
        }
      />

      {loading ? (
        <LoadingState label={t.common.loading} rows={4} />
      ) : errorMsg ? (
        <EmptyState
          icon={AlertTriangle}
          title={t.common.loadErrorTitle}
          description={errorMsg}
          action={
            <Button variant="outline" onClick={handleRetry}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.common.retry}</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <div className="flex items-center gap-0.5 rounded-full border border-border/80 bg-surface p-1 shadow-card">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={copy.previousPeriod}
                  onClick={() =>
                    setAnchorISO((prev) =>
                      shiftCalendarAnchor(prev, viewMode, -1, locale)
                    )
                  }
                  className="h-8 w-8 rounded-full"
                >
                  <DirectionalIcon icon={ChevronLeft} className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setAnchorISO(todayISO)}
                  disabled={anchorISO === todayISO}
                  className="h-8 rounded-full px-3 text-xs font-bold"
                >
                  {t.common.today}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={copy.nextPeriod}
                  onClick={() =>
                    setAnchorISO((prev) =>
                      shiftCalendarAnchor(prev, viewMode, 1, locale)
                    )
                  }
                  className="h-8 w-8 rounded-full"
                >
                  <DirectionalIcon icon={ChevronRight} className="h-4 w-4" />
                </Button>
              </div>
              <h2
                id="calendar-period-heading"
                aria-live="polite"
                className="min-w-0 font-display text-2xl font-semibold tracking-[-0.035em] text-ink sm:text-[1.7rem]"
              >
                {periodHeading}
              </h2>
            </div>

            <Tabs value={viewMode} onValueChange={handleSelectView}>
              <TabsList className="flex-wrap border-border/80 bg-surface shadow-card">
                <TabsTrigger value="month">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.viewMonth}</span>
                </TabsTrigger>
                <TabsTrigger value="week">
                  <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.viewWeek}</span>
                </TabsTrigger>
                <TabsTrigger value="day">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.viewDay}</span>
                </TabsTrigger>
                <TabsTrigger value="agenda">
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.viewAgenda}</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {viewMode === "month" ? (
            <CalendarMonthView
              anchorISO={anchorISO}
              tasks={tasks}
              events={events}
              doneTaskIds={doneTaskIds}
              onEditEvent={handleOpenEdit}
              onToggleTask={handleToggleTaskSync}
              onOpenDay={handleOpenDay}
            />
          ) : viewMode === "week" ? (
            <CalendarWeekView
              anchorISO={anchorISO}
              tasks={tasks}
              events={events}
              doneTaskIds={doneTaskIds}
              onEditEvent={handleOpenEdit}
              onToggleTask={handleToggleTaskSync}
              onOpenDay={handleOpenDay}
            />
          ) : viewMode === "day" ? (
            <CalendarDayView
              dateISO={anchorISO}
              tasks={tasks}
              events={events}
              doneTaskIds={doneTaskIds}
              onEditEvent={handleOpenEdit}
              onToggleTask={handleToggleTaskSync}
              onCreateEvent={handleOpenCreate}
            />
          ) : (
            <CalendarAgendaView
              anchorISO={anchorISO}
              tasks={tasks}
              events={events}
              doneTaskIds={doneTaskIds}
              onEditEvent={handleOpenEdit}
              onToggleTask={handleToggleTaskSync}
              onOpenDay={handleOpenDay}
              onCreateEvent={handleOpenCreate}
            />
          )}
        </div>
      )}

      <CalendarEventFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingEvent(null);
        }}
        event={editingEvent}
        defaultDate={anchorISO}
        onSubmit={handleEventSubmit}
        onRequestDelete={handleRequestDelete}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={formCopy.deleteConfirmTitle}
        description={formatMessage(formCopy.deleteConfirmDescription, {
          title: deleteTarget?.title ?? "",
        })}
        confirmLabel={t.common.delete}
        variant="danger"
        busy={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
