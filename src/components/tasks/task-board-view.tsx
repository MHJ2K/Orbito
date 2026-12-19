"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BoardCardContent,
  type BoardCardActions,
} from "@/components/tasks/task-board-card";
import { BoardColumn } from "@/components/tasks/task-board-column";
import {
  isColumnDroppableId,
  parseColumnDroppableId,
  type BoardDropData,
} from "@/components/tasks/task-board-utils";
import {
  moveTaskInColumns,
  sortTasksForBoard,
  type BoardColumnData,
} from "@/features/tasks/task-board-logic";
import {
  getStatusDisplayName,
  type TaskStatusMap,
} from "@/features/tasks/task-status-logic";
import { useLocale } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/formatters";
import { cn } from "@/lib/utils/cn";
import type { Project, Task, TaskStatus } from "@/types/domain";

export interface TaskBoardColumnModel {
  status: TaskStatus;
  tasks: Task[];
}

export interface TaskBoardViewProps {
  columns: readonly TaskBoardColumnModel[];
  statusMap: TaskStatusMap;
  projectMap: Map<string, Project>;
  hideProjectChip?: boolean;
  compact?: boolean;
  canManageStatuses?: boolean;
  onAddTask: (statusId: string, title: string) => Promise<boolean>;
  onMoveTask: (
    task: Task,
    targetStatusId: string,
    targetIndex: number
  ) => Promise<boolean> | boolean;
  cardActions: BoardCardActions;
  onCreateStatus?: () => void;
  onEditStatus?: (status: TaskStatus) => void;
  onDeleteStatus?: (status: TaskStatus) => void;
  onMoveStatusOrder?: (
    status: TaskStatus,
    direction: "left" | "right"
  ) => void;
}

type LocalBoardColumn = BoardColumnData;

function buildLocalColumns(
  columns: readonly TaskBoardColumnModel[]
): LocalBoardColumn[] {
  return columns.map((column) => ({
    status: column.status,
    tasks: sortTasksForBoard(column.tasks),
  }));
}

export function TaskBoardView({
  columns,
  statusMap,
  projectMap,
  hideProjectChip = false,
  compact = false,
  canManageStatuses = false,
  onAddTask,
  onMoveTask,
  cardActions,
  onCreateStatus,
  onEditStatus,
  onDeleteStatus,
  onMoveStatusOrder,
}: TaskBoardViewProps) {
  const { locale, dictionary: t } = useLocale();
  const copy = t.pages.tasks.board;
  const isRtl = locale === "fa";

  const [localColumns, setLocalColumns] = useState<LocalBoardColumn[]>(() =>
    buildLocalColumns(columns)
  );
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [overStatusId, setOverStatusId] = useState<string | null>(null);

  const columnsRef = useRef(localColumns);
  const latestColumnsRef = useRef(columns);
  const dragStartColumnsRef = useRef(localColumns);
  const isDraggingRef = useRef(false);
  const pendingPersistRef = useRef(false);
  const pendingSyncRef = useRef(false);

  const commitColumns = useCallback(
    (updater: (previous: LocalBoardColumn[]) => LocalBoardColumn[]) => {
      const next = updater(columnsRef.current);
      if (next === columnsRef.current) return;
      columnsRef.current = next;
      setLocalColumns(next);
    },
    []
  );

  // Keep the local optimistic copy in sync with persisted props unless a drag
  // or a pending save is currently owning the board order.
  useEffect(() => {
    latestColumnsRef.current = columns;
    if (isDraggingRef.current || pendingPersistRef.current) {
      pendingSyncRef.current = true;
      return;
    }
    pendingSyncRef.current = false;
    const next = buildLocalColumns(columns);
    columnsRef.current = next;
    setLocalColumns(next);
  }, [columns]);

  const moveOptions = useMemo(
    () => columns.map((column) => column.status),
    [columns]
  );

  const columnLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const column of columns) {
      map.set(
        column.status.id,
        getStatusDisplayName(column.status, t.taskStatus)
      );
    }
    return map;
  }, [columns, t.taskStatus]);

  const taskById = useMemo(() => {
    const map = new Map<string, Task>();
    for (const column of localColumns) {
      for (const task of column.tasks) {
        map.set(task.id, task);
      }
    }
    return map;
  }, [localColumns]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const activeTask = activeTaskId ? taskById.get(activeTaskId) ?? null : null;
  const activeColumn = activeTaskId
    ? localColumns.find((column) =>
        column.tasks.some((task) => task.id === activeTaskId)
      )
    : undefined;

  const handleDragStart = (event: DragStartEvent) => {
    const activeId = String(event.active.id);
    const sourceColumn = columnsRef.current.find((column) =>
      column.tasks.some((task) => task.id === activeId)
    );
    dragStartColumnsRef.current = columnsRef.current;
    isDraggingRef.current = true;
    setActiveTaskId(activeId);
    setOverStatusId(sourceColumn?.status.id ?? null);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) {
      setOverStatusId(null);
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);
    const overData = over.data.current as BoardDropData | undefined;
    const overColumnId =
      overData?.statusId ??
      (isColumnDroppableId(overId)
        ? parseColumnDroppableId(overId)
        : undefined);

    if (!overColumnId || !columnLabelById.has(overColumnId)) return;
    setOverStatusId(overColumnId);
    if (activeId === overId) return;

    const current = columnsRef.current;
    const activeColumn = current.find((column) =>
      column.tasks.some((task) => task.id === activeId)
    );
    if (!activeColumn || activeColumn.status.id === overColumnId) return;

    const targetColumn = current.find(
      (column) => column.status.id === overColumnId
    );
    if (!targetColumn) return;

    let insertIndex = targetColumn.tasks.length;
    if (overData?.type === "task") {
      const overIndex = targetColumn.tasks.findIndex(
        (task) => task.id === overId
      );
      if (overIndex !== -1) insertIndex = overIndex;
    }

    const next = moveTaskInColumns(
      current,
      activeId,
      overColumnId,
      insertIndex
    );
    if (next) commitColumns(() => next);
  };

  const rollbackToLatestProps = () => {
    pendingSyncRef.current = false;
    const next = buildLocalColumns(latestColumnsRef.current);
    columnsRef.current = next;
    setLocalColumns(next);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    const activeId = String(active.id);
    const current = columnsRef.current;
    const sourceColumn = current.find((column) =>
      column.tasks.some((task) => task.id === activeId)
    );
    const draggedTask = sourceColumn?.tasks.find((task) => task.id === activeId);

    isDraggingRef.current = false;
    setActiveTaskId(null);
    setOverStatusId(null);

    if (!over || !draggedTask || !sourceColumn) {
      rollbackToLatestProps();
      return;
    }

    const overId = String(over.id);
    const overData = over.data.current as BoardDropData | undefined;
    const overColumnId =
      overData?.statusId ??
      (isColumnDroppableId(overId)
        ? parseColumnDroppableId(overId)
        : undefined);
    const targetColumn = overColumnId
      ? current.find((column) => column.status.id === overColumnId)
      : undefined;

    if (!overColumnId || !targetColumn) {
      rollbackToLatestProps();
      return;
    }

    let targetIndex: number;
    if (overData?.type === "task") {
      const overIndex = targetColumn.tasks.findIndex(
        (task) => task.id === overId
      );
      targetIndex =
        overIndex === -1
          ? targetColumn.tasks.filter((task) => task.id !== activeId).length
          : overIndex;
    } else {
      targetIndex = targetColumn.tasks.filter(
        (task) => task.id !== activeId
      ).length;
    }

    const finalColumns =
      moveTaskInColumns(current, activeId, overColumnId, targetIndex) ??
      current;
    commitColumns(() => finalColumns);

    pendingPersistRef.current = true;
    let succeeded = false;
    try {
      const result = await onMoveTask(
        draggedTask,
        overColumnId,
        targetIndex
      );
      succeeded = result !== false;
    } catch {
      succeeded = false;
    }
    pendingPersistRef.current = false;

    if (!succeeded) {
      rollbackToLatestProps();
      return;
    }
    if (pendingSyncRef.current) {
      pendingSyncRef.current = false;
      const synced = buildLocalColumns(latestColumnsRef.current);
      columnsRef.current = synced;
      setLocalColumns(synced);
    }
  };

  const handleDragCancel = () => {
    isDraggingRef.current = false;
    pendingSyncRef.current = false;
    setActiveTaskId(null);
    setOverStatusId(null);
    const restored = buildLocalColumns(latestColumnsRef.current);
    columnsRef.current = restored;
    setLocalColumns(restored);
  };

  const announcements: Announcements = {
    onDragStart({ active }) {
      const task = taskById.get(String(active.id));
      return task
        ? formatMessage(copy.pickedUp, { title: task.title })
        : undefined;
    },
    onDragOver({ active, over }) {
      const task = taskById.get(String(active.id));
      const overData = over?.data.current as BoardDropData | undefined;
      const label = overData?.statusId
        ? columnLabelById.get(overData.statusId)
        : undefined;
      if (!task || !label) return undefined;
      return formatMessage(copy.movedOver, {
        title: task.title,
        status: label,
      });
    },
    onDragEnd({ active, over }) {
      const task = taskById.get(String(active.id));
      if (!task) return undefined;
      const overData = over?.data.current as BoardDropData | undefined;
      const label = overData?.statusId
        ? columnLabelById.get(overData.statusId)
        : undefined;
      if (!over || !label) {
        return formatMessage(copy.cancelled, { title: task.title });
      }
      return formatMessage(copy.dropped, {
        title: task.title,
        status: label,
      });
    },
    onDragCancel({ active }) {
      const task = taskById.get(String(active.id));
      return task
        ? formatMessage(copy.cancelled, { title: task.title })
        : undefined;
    },
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={(event) => void handleDragEnd(event)}
      onDragCancel={handleDragCancel}
      accessibility={{ announcements }}
    >
      <div className="-mx-1 flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto px-1 pb-3">
        {localColumns.map((column, index) => (
          <BoardColumn
            key={column.status.id}
            status={column.status}
            tasks={column.tasks}
            projectMap={projectMap}
            statusMap={statusMap}
            moveOptions={moveOptions}
            hideProjectChip={hideProjectChip}
            compact={compact}
            isDropTarget={overStatusId === column.status.id}
            canManageStatuses={canManageStatuses}
            canMoveLeft={isRtl ? index < localColumns.length - 1 : index > 0}
            canMoveRight={isRtl ? index > 0 : index < localColumns.length - 1}
            cardActions={cardActions}
            onAddTask={onAddTask}
            onEditStatus={onEditStatus}
            onDeleteStatus={onDeleteStatus}
            onMoveStatusOrder={onMoveStatusOrder}
          />
        ))}

        {canManageStatuses && onCreateStatus ? (
          <button
            type="button"
            onClick={onCreateStatus}
            aria-label={copy.newStatus}
            title={copy.newStatus}
            className={cn(
              "group flex w-14 shrink-0 snap-start flex-col items-center justify-center gap-2.5 self-stretch rounded-2xl border border-dashed border-border-strong/70 bg-surface-subtle/20 px-2 py-6 text-ink-secondary transition-colors hover:border-accent/50 hover:bg-accent-soft/25 hover:text-accent sm:w-12",
              compact ? "min-h-[9rem]" : "min-h-[12rem]"
            )}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-ink-secondary shadow-[0_1px_2px_rgba(35,29,22,0.05)] transition-colors group-hover:bg-accent group-hover:text-accent-foreground">
              <Plus className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        ) : null}
      </div>

      <DragOverlay
        dropAnimation={{
          duration: 240,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {activeTask ? (
          <BoardCardContent
            task={activeTask}
            project={
              activeTask.projectId
                ? projectMap.get(activeTask.projectId)
                : undefined
            }
            statusMap={statusMap}
            displayStatus={activeColumn?.status}
            hideProjectChip={hideProjectChip}
            isOverlay
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
