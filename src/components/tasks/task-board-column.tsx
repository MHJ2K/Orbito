"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Edit3,
  MoreHorizontal,
  Plus,
  Trash2,
} from "lucide-react";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import {
  SortableBoardCard,
  type BoardCardActions,
} from "@/components/tasks/task-board-card";
import { getColumnDroppableId } from "@/components/tasks/task-board-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  getStatusDisplayName,
  type TaskStatusMap,
} from "@/features/tasks/task-status-logic";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import { ACCENT_COLOR_STYLES } from "@/lib/utils/colors";
import { cn } from "@/lib/utils/cn";
import type { Project, Task, TaskStatus } from "@/types/domain";

export interface BoardColumnProps {
  status: TaskStatus;
  tasks: Task[];
  projectMap: Map<string, Project>;
  statusMap: TaskStatusMap;
  moveOptions: readonly TaskStatus[];
  hideProjectChip?: boolean;
  compact?: boolean;
  isDropTarget: boolean;
  canManageStatuses: boolean;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  cardActions: BoardCardActions;
  onAddTask: (statusId: string, title: string) => Promise<boolean>;
  onEditStatus?: (status: TaskStatus) => void;
  onDeleteStatus?: (status: TaskStatus) => void;
  onMoveStatusOrder?: (
    status: TaskStatus,
    direction: "left" | "right"
  ) => void;
}

export function BoardColumn({
  status,
  tasks,
  projectMap,
  statusMap,
  moveOptions,
  hideProjectChip = false,
  compact = false,
  isDropTarget,
  canManageStatuses,
  canMoveLeft,
  canMoveRight,
  cardActions,
  onAddTask,
  onEditStatus,
  onDeleteStatus,
  onMoveStatusOrder,
}: BoardColumnProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.tasks;
  const boardCopy = copy.board;
  const label = getStatusDisplayName(status, t.taskStatus);
  const palette = ACCENT_COLOR_STYLES[status.color];
  const isCompleted = status.kind === "done";

  const { setNodeRef } = useDroppable({
    id: getColumnDroppableId(status.id),
    data: { type: "column", statusId: status.id },
  });

  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const closeQuickAdd = () => {
    if (saving) return;
    setAdding(false);
    setDraft("");
  };

  const handleQuickAdd = async (event: FormEvent) => {
    event.preventDefault();
    const title = draft.trim();
    if (!title || saving) return;
    setSaving(true);
    const created = await onAddTask(status.id, title);
    setSaving(false);
    if (created) {
      setDraft("");
      setAdding(false);
    }
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeQuickAdd();
    }
  };

  return (
    <section
      ref={setNodeRef}
      aria-label={label}
      title={isCompleted ? boardCopy.completedColumnLabel : undefined}
      className={cn(
        "relative flex w-[82vw] max-w-[300px] shrink-0 snap-start flex-col rounded-2xl border border-border/70 bg-surface-subtle/40 p-3 pt-4 transition-[border-color,background-color,box-shadow] duration-200 sm:w-auto sm:min-w-[240px] sm:max-w-none sm:flex-1",
        compact ? "min-h-[11rem]" : "min-h-[24rem]",
        isDropTarget &&
          "border-accent/60 bg-accent-soft/25 shadow-[0_0_0_3px_var(--accent-soft)]"
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-4 top-0 h-[3px] rounded-b-full opacity-80",
          palette.bar
        )}
      />

      <div className="mb-3 flex items-center justify-between gap-2 px-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className={cn("h-2 w-2 shrink-0 rounded-full", palette.dot)}
          />
          <h2
            className="truncate font-display text-sm font-semibold tracking-tight text-ink"
            dir="auto"
          >
            {label}
          </h2>
          {isCompleted ? (
            <CheckCircle2
              className="h-3.5 w-3.5 shrink-0 text-success"
              aria-hidden="true"
            />
          ) : null}
          <Badge variant="neutral">{formatNumber(tasks.length, locale)}</Badge>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setAdding(true)}
            aria-label={`${copy.newTask} (${label})`}
            className="h-8 w-8 rounded-full bg-surface text-ink-secondary shadow-[0_1px_2px_rgba(35,29,22,0.04)] hover:text-ink"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>

          {canManageStatuses ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={formatMessage(boardCopy.columnActionsAria, {
                    status: label,
                  })}
                  className="h-8 w-8 rounded-full text-ink-muted hover:text-ink"
                >
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => onEditStatus?.(status)}>
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{boardCopy.editStatus}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!canMoveLeft}
                  onSelect={() => onMoveStatusOrder?.(status, "left")}
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{boardCopy.moveLeft}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={!canMoveRight}
                  onSelect={() => onMoveStatusOrder?.(status, "right")}
                >
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{boardCopy.moveRight}</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => onDeleteStatus?.(status)}
                  className="text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{boardCopy.deleteStatus}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>

      <SortableContext
        items={tasks.map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex flex-1 flex-col gap-2.5">
          {tasks.map((task) => (
            <SortableBoardCard
              key={task.id}
              task={task}
              status={status}
              project={
                task.projectId ? projectMap.get(task.projectId) : undefined
              }
              statusMap={statusMap}
              moveOptions={moveOptions}
              hideProjectChip={hideProjectChip}
              actions={cardActions}
            />
          ))}

          {tasks.length === 0 ? (
            <div
              className={cn(
                "flex flex-1 items-center justify-center rounded-xl border border-dashed border-border-strong/60 px-3 text-center text-xs text-ink-muted",
                compact ? "min-h-14" : "min-h-24"
              )}
            >
              {boardCopy.emptyColumn}
            </div>
          ) : null}
        </div>
      </SortableContext>

      <div className="mt-2.5">
        {adding ? (
          <form
            onSubmit={(event) => void handleQuickAdd(event)}
            className="space-y-2 rounded-xl border border-border bg-surface p-2.5 shadow-card"
          >
            <Input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={boardCopy.addCardPlaceholder}
              aria-label={formatMessage(boardCopy.quickAddAria, {
                status: label,
              })}
              maxLength={300}
              disabled={saving}
              autoFocus
              className="h-9 rounded-lg bg-transparent px-1 text-[13px] shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
            />
            <div className="flex items-center gap-1.5">
              <Button
                type="submit"
                size="sm"
                disabled={saving || draft.trim().length === 0}
                className="h-8 rounded-lg px-3 text-xs"
              >
                {boardCopy.addCard}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={closeQuickAdd}
                disabled={saving}
                className="h-8 rounded-lg px-2.5 text-xs"
              >
                {t.common.cancel}
              </Button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            aria-label={formatMessage(boardCopy.quickAddAria, {
              status: label,
            })}
            className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-surface hover:text-ink"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{boardCopy.addCard}</span>
          </button>
        )}
      </div>
    </section>
  );
}
