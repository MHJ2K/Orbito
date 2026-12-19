"use client";

import {
  AlertTriangle,
  Plus,
  Repeat,
  RotateCcw,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { HabitCard } from "@/components/habits/habit-card";
import {
  HabitFormDialog,
  type HabitFormValues,
} from "@/components/habits/habit-form-dialog";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { ProgressBar } from "@/components/ui/progress";
import { SearchInput } from "@/components/ui/search-input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  filterHabits,
  getHabitTodaySummary,
  type HabitStatusFilter,
} from "@/features/habits/habit-logic";
import {
  formatLocalizedDate,
  getTodayISODate,
} from "@/lib/dates/format";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import { habitsRepository } from "@/lib/storage/repositories/habits";
import { useToastStore } from "@/stores/toast-store";
import { useUIStore } from "@/stores/ui-store";
import type {
  Habit,
  HabitCompletion,
  ISODateString,
} from "@/types/domain";

async function loadHabitsData(): Promise<{
  habits: Habit[];
  completions: HabitCompletion[];
} | null> {
  const [habitsRes, completionsRes] = await Promise.all([
    habitsRepository.getAll(),
    habitsRepository.getAllCompletions(),
  ]);

  if (!habitsRes.ok || !completionsRes.ok) {
    return null;
  }

  return { habits: habitsRes.data, completions: completionsRes.data };
}

export function HabitsShell() {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.habits;
  const dataVersion = useUIStore((state) => state.dataVersion);
  const bumpDataVersion = useUIStore((state) => state.bumpDataVersion);
  const showToast = useToastStore((state) => state.showToast);

  const [loading, setLoading] = useState(true);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completions, setCompletions] = useState<HabitCompletion[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<HabitStatusFilter>("active");

  const [formOpen, setFormOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Habit | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingKeys, setPendingKeys] = useState<ReadonlySet<string>>(
    () => new Set()
  );

  useEffect(() => {
    let cancelled = false;

    void loadHabitsData()
      .then((result) => {
        if (cancelled) return;
        if (!result) {
          setErrorMsg(t.storage.errorGeneric);
          setLoading(false);
          return;
        }
        setHabits(result.habits);
        setCompletions(result.completions);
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
  const todaySummary = useMemo(
    () => getHabitTodaySummary(habits, completions, todayISO),
    [habits, completions, todayISO]
  );
  const visibleHabits = useMemo(
    () => filterHabits(habits, search, statusFilter),
    [habits, search, statusFilter]
  );

  const handleRetry = () => {
    setLoading(true);
    setErrorMsg(null);
    setReloadToken((value) => value + 1);
  };

  const handleOpenCreate = () => {
    setEditingHabit(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (habit: Habit) => {
    setEditingHabit(habit);
    setFormOpen(true);
  };

  const handleFormSubmit = async (values: HabitFormValues) => {
    if (editingHabit) {
      const result = await habitsRepository.update(editingHabit.id, values);
      if (!result.ok) {
        showToast({ title: t.storage.errorGeneric, variant: "danger" });
        return;
      }
      showToast({ title: copy.updatedToast, variant: "success" });
    } else {
      const result = await habitsRepository.create({
        ...values,
        archived: false,
      });
      if (!result.ok) {
        showToast({ title: t.storage.errorGeneric, variant: "danger" });
        return;
      }
      setSearch("");
      setStatusFilter("active");
      showToast({ title: copy.createdToast, variant: "success" });
    }

    setFormOpen(false);
    setEditingHabit(null);
    bumpDataVersion();
  };

  const handleToggleDate = async (
    habit: Habit,
    dateISO: ISODateString
  ) => {
    const key = `${habit.id}:${dateISO}`;
    setPendingKeys((previous) => {
      if (previous.has(key)) return previous;
      const next = new Set(previous);
      next.add(key);
      return next;
    });

    const result = await habitsRepository.toggleCompletion(habit.id, dateISO);

    setPendingKeys((previous) => {
      if (!previous.has(key)) return previous;
      const next = new Set(previous);
      next.delete(key);
      return next;
    });

    if (!result.ok) {
      showToast({ title: copy.toggleErrorToast, variant: "danger" });
      return;
    }

    bumpDataVersion();
  };

  const handleToggleDateSync = (habit: Habit, dateISO: ISODateString) => {
    if (pendingKeys.has(`${habit.id}:${dateISO}`)) return;
    void handleToggleDate(habit, dateISO);
  };

  const handleToggleArchive = async (habit: Habit) => {
    const nextArchived = !habit.archived;
    const result = await habitsRepository.update(habit.id, {
      archived: nextArchived,
    });
    if (!result.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }

    showToast({
      title: nextArchived ? copy.archivedToast : copy.restoredToast,
      variant: "success",
    });
    bumpDataVersion();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const result = await habitsRepository.delete(deleteTarget.id);
    setDeleting(false);
    setDeleteTarget(null);

    if (!result.ok) {
      showToast({ title: t.storage.errorGeneric, variant: "danger" });
      return;
    }

    showToast({ title: copy.deletedToast, variant: "success" });
    bumpDataVersion();
  };

  const hasSearch = search.trim().length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={copy.title}
        description={copy.subtitle}
        actions={
          <Button onClick={handleOpenCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{copy.createAction}</span>
          </Button>
        }
      />

      {loading ? (
        <LoadingState label={t.common.loading} rows={3} />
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
      ) : habits.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title={copy.emptyTitle}
          description={copy.emptyDescription}
          action={
            <Button onClick={handleOpenCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{copy.createAction}</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          <section
            aria-labelledby="habits-today-heading"
            className="relative overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 start-0 w-1 bg-success"
            />
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-success-soft text-success">
                  <Repeat className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="eyebrow text-[10.5px]">{copy.todayHeading}</p>
                  <h2
                    id="habits-today-heading"
                    className="mt-1 font-display text-xl font-semibold tracking-[-0.03em] text-ink sm:text-2xl"
                  >
                    {formatLocalizedDate(todayISO, locale, "full")}
                  </h2>
                  {todaySummary.total > 0 ? (
                    <p className="mt-1.5 text-[13px] text-ink-secondary">
                      {formatMessage(copy.todaySummary, {
                        completed: formatNumber(todaySummary.completed, locale),
                        total: formatNumber(todaySummary.total, locale),
                      })}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[13px] text-ink-muted">
                      {copy.noScheduledToday}
                    </p>
                  )}
                </div>
              </div>

              {todaySummary.total > 0 ? (
                <div className="w-full shrink-0 sm:w-56">
                  <div className="mb-2 flex items-baseline justify-end gap-1.5">
                    <span className="font-display text-3xl font-semibold leading-none tracking-[-0.04em] text-ink">
                      {formatNumber(todaySummary.completed, locale)}
                    </span>
                    <span className="font-display text-lg font-medium leading-none text-ink-muted">
                      / {formatNumber(todaySummary.total, locale)}
                    </span>
                  </div>
                  <ProgressBar
                    value={todaySummary.completed}
                    max={todaySummary.total}
                    label={copy.todayProgressLabel}
                    indicatorClassName="bg-success"
                  />
                </div>
              ) : null}
            </div>
          </section>

          <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-surface p-3 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              className="w-full sm:max-w-xs"
            />

            <Tabs
              value={statusFilter}
              onValueChange={(value) =>
                setStatusFilter(value as HabitStatusFilter)
              }
            >
              <TabsList
                aria-label={copy.filterLabel}
                className="w-full border-transparent bg-surface-subtle/80 sm:w-auto"
              >
                <TabsTrigger value="active" className="flex-1 sm:flex-none">
                  {copy.filterActive}
                </TabsTrigger>
                <TabsTrigger value="all" className="flex-1 sm:flex-none">
                  {copy.filterAll}
                </TabsTrigger>
                <TabsTrigger value="archived" className="flex-1 sm:flex-none">
                  {copy.filterArchived}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {visibleHabits.length === 0 ? (
            !hasSearch && statusFilter === "active" ? (
              <EmptyState
                icon={Repeat}
                title={copy.emptyActiveTitle}
                description={copy.emptyActiveDescription}
                action={
                  <Button
                    variant="outline"
                    onClick={() => setStatusFilter("archived")}
                  >
                    {copy.showArchivedHabits}
                  </Button>
                }
              />
            ) : !hasSearch && statusFilter === "archived" ? (
              <EmptyState
                icon={Repeat}
                title={copy.emptyArchivedTitle}
                description={copy.emptyArchivedDescription}
                action={
                  <Button
                    variant="outline"
                    onClick={() => setStatusFilter("active")}
                  >
                    {copy.showActiveHabits}
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={Repeat}
                title={copy.filteredEmptyTitle}
                description={copy.filteredEmptyDescription}
                action={
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("active");
                    }}
                  >
                    {copy.clearFilters}
                  </Button>
                }
              />
            )
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {visibleHabits.map((habit, index) => (
                <div
                  key={habit.id}
                  className="animate-rise"
                  style={{ animationDelay: `${Math.min(index, 6) * 50}ms` }}
                >
                  <HabitCard
                    habit={habit}
                    completions={completions}
                    todayISO={todayISO}
                    pendingKeys={pendingKeys}
                    onToggleDate={handleToggleDateSync}
                    onEdit={handleOpenEdit}
                    onToggleArchive={(target) => {
                      void handleToggleArchive(target);
                    }}
                    onDelete={setDeleteTarget}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <HabitFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingHabit(null);
        }}
        habit={editingHabit}
        onSubmit={handleFormSubmit}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={copy.deleteConfirmTitle}
        description={formatMessage(copy.deleteConfirmDescription, {
          name: deleteTarget?.name ?? "",
        })}
        confirmLabel={t.common.delete}
        variant="danger"
        busy={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
