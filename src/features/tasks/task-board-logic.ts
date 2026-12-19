import type { Task, TaskStatus } from "@/types/domain";

export interface BoardTaskUpdate {
  id: string;
  status: string;
  order: number;
  changedStatus: boolean;
}

export interface BoardMoveResult {
  taskId: string;
  targetStatusId: string;
  previousStatusId: string;
  statusChanged: boolean;
  targetIndex: number;
  updates: BoardTaskUpdate[];
}

export interface BoardColumnData {
  status: TaskStatus;
  tasks: Task[];
}

/** Board columns use manual order, with creation time as a stable tiebreaker. */
export function sortTasksForBoard(tasks: readonly Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    const createdDiff = a.createdAt.localeCompare(b.createdAt);
    if (createdDiff !== 0) return createdDiff;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Inserts a task into a column at a final 0-based index (the index the task
 * should occupy after removal from its previous position). Returns new column
 * objects so React state updates remain immutable.
 */
export function moveTaskInColumns(
  columns: readonly BoardColumnData[],
  activeId: string,
  targetColumnId: string,
  targetIndex: number
): BoardColumnData[] | null {
  let activeTask: Task | undefined;
  for (const column of columns) {
    const found = column.tasks.find((task) => task.id === activeId);
    if (found) {
      activeTask = found;
      break;
    }
  }
  if (!activeTask) return null;

  const targetExists = columns.some(
    (column) => column.status.id === targetColumnId
  );
  if (!targetExists) return null;

  const withoutActive = columns.map((column) => ({
    status: column.status,
    tasks: column.tasks.filter((task) => task.id !== activeId),
  }));
  const target = withoutActive.find(
    (column) => column.status.id === targetColumnId
  );
  if (!target) return null;

  const clamped = Math.min(
    Math.max(0, Math.trunc(targetIndex)),
    target.tasks.length
  );
  target.tasks.splice(clamped, 0, activeTask);
  return withoutActive;
}

/**
 * Computes the persisted order changes for dropping a task into a status
 * column at a final 0-based index. Droppable columns and optimistic UI share
 * this same insertion rule.
 */
export function applyBoardMove(
  tasks: readonly Task[],
  activeId: string,
  targetStatusId: string,
  targetIndex: number
): BoardMoveResult | null {
  const activeTask = tasks.find((task) => task.id === activeId);
  if (!activeTask) return null;

  const targetColumn = sortTasksForBoard(
    tasks.filter((task) => task.status === targetStatusId && task.id !== activeId)
  );
  const clampedIndex = Math.min(
    Math.max(0, Math.trunc(targetIndex)),
    targetColumn.length
  );
  const reordered: Task[] = [...targetColumn];
  reordered.splice(clampedIndex, 0, activeTask);

  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const updates: BoardTaskUpdate[] = [];

  reordered.forEach((task, order) => {
    const current = taskById.get(task.id);
    if (!current) return;
    const changedStatus = current.status !== targetStatusId;
    if (changedStatus || current.order !== order) {
      updates.push({
        id: current.id,
        status: targetStatusId,
        order,
        changedStatus,
      });
    }
  });

  return {
    taskId: activeId,
    targetStatusId,
    previousStatusId: activeTask.status,
    statusChanged: activeTask.status !== targetStatusId,
    targetIndex: clampedIndex,
    updates,
  };
}

export function getNextOrder(tasksInColumn: readonly Pick<Task, "order">[]): number {
  let next = 0;
  for (const task of tasksInColumn) {
    if (task.order >= next) next = task.order + 1;
  }
  return next;
}
