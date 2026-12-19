import { applyBoardMove } from "@/features/tasks/task-board-logic";
import {
  buildStatusMap,
  getReopenStatusId,
  getStatusKind,
  isTaskDone,
  type TaskStatusMap,
} from "@/features/tasks/task-status-logic";
import { calculateNextRecurrenceDate } from "@/features/tasks/task-logic";
import { getTodayISODate } from "@/lib/dates/format";
import { taskStatusesRepository } from "@/lib/storage/repositories/task-statuses";
import { tasksRepository } from "@/lib/storage/repositories/tasks";
import type { ISODateString, Task, TaskStatus } from "@/types/domain";

export type TaskStatusChangeResult =
  | { ok: true; task: Task; spawnedRecurring: boolean }
  | { ok: false; message: string };

export interface BoardMoveOptions {
  todayISO?: ISODateString;
  statuses?: readonly TaskStatus[];
  statusMap?: TaskStatusMap;
}

export type BoardMoveResult =
  | {
      ok: true;
      moved: boolean;
      statusChanged: boolean;
      spawnedRecurring: boolean;
    }
  | { ok: false; message: string };

interface ResolvedStatuses {
  statuses: readonly TaskStatus[];
  statusMap: TaskStatusMap;
}

async function resolveStatusContext(
  options: BoardMoveOptions
): Promise<ResolvedStatuses> {
  if (options.statuses && options.statusMap) {
    return { statuses: options.statuses, statusMap: options.statusMap };
  }
  if (options.statuses) {
    return {
      statuses: options.statuses,
      statusMap: buildStatusMap(options.statuses),
    };
  }
  if (options.statusMap) {
    return {
      statuses: Array.from(options.statusMap.values()),
      statusMap: options.statusMap,
    };
  }
  const result = await taskStatusesRepository.getAll();
  if (result.ok) {
    return {
      statuses: result.data,
      statusMap: buildStatusMap(result.data),
    };
  }
  return { statuses: [], statusMap: new Map() };
}

async function spawnNextRecurrence(
  task: Task,
  statuses: readonly TaskStatus[],
  todayISO: ISODateString
): Promise<boolean> {
  if (!task.recurrence) return false;
  const nextDue = calculateNextRecurrenceDate(
    task.dueDate,
    task.recurrence,
    todayISO
  );
  // Recurring follow-ups start again in the board's first open column.
  const reopenStatusId = getReopenStatusId(statuses, task.projectId);
  const nextRes = await tasksRepository.create({
    title: task.title,
    description: task.description,
    status: reopenStatusId,
    priority: task.priority,
    dueDate: nextDue,
    scheduledTime: task.scheduledTime,
    projectId: task.projectId,
    tags: task.tags,
    subtasks: task.subtasks.map((subtask) => ({
      ...subtask,
      completed: false,
    })),
    recurrence: task.recurrence,
  });
  return nextRes.ok;
}

/**
 * Persists a status change and creates the next occurrence when a recurring
 * task enters the completed column. Kept outside components so every view
 * shares the same behavior.
 */
export async function changeTaskStatus(
  task: Task,
  nextStatusId: string,
  options: BoardMoveOptions = {}
): Promise<TaskStatusChangeResult> {
  if (task.status === nextStatusId) {
    return { ok: true, task, spawnedRecurring: false };
  }

  const { statuses, statusMap } = await resolveStatusContext(options);
  const wasDone = isTaskDone(task, statusMap);
  const nextDone = getStatusKind(nextStatusId, statusMap) === "done";

  const updateRes = await tasksRepository.update(task.id, {
    status: nextStatusId,
  });
  if (!updateRes.ok) {
    return { ok: false, message: updateRes.error.message };
  }

  let spawnedRecurring = false;
  if (!wasDone && nextDone && task.recurrence) {
    spawnedRecurring = await spawnNextRecurrence(
      task,
      statuses,
      options.todayISO ?? getTodayISODate()
    );
  }

  return { ok: true, task: updateRes.data, spawnedRecurring };
}

/**
 * Applies a Kanban drag-and-drop move: reorders cards inside the target
 * column, changes status when crossing columns, and spawns the next
 * recurring occurrence when a card enters a completed column.
 */
export async function moveTaskOnBoard(params: {
  tasks: readonly Task[];
  taskId: string;
  targetStatusId: string;
  targetIndex: number;
} & BoardMoveOptions): Promise<BoardMoveResult> {
  const { tasks, taskId, targetStatusId, targetIndex } = params;
  const drop = applyBoardMove(tasks, taskId, targetStatusId, targetIndex);
  if (!drop || drop.updates.length === 0) {
    return {
      ok: true,
      moved: false,
      statusChanged: false,
      spawnedRecurring: false,
    };
  }

  const task = tasks.find((item) => item.id === taskId);
  if (!task) {
    return { ok: false, message: "Task was not found." };
  }

  const { statuses, statusMap } = await resolveStatusContext(params);
  const wasDone = isTaskDone(task, statusMap);
  const targetDone = getStatusKind(targetStatusId, statusMap) === "done";

  const applyRes = await tasksRepository.applyBoardPositions(
    drop.updates.map((update) => ({
      id: update.id,
      status: update.status,
      order: update.order,
    }))
  );
  if (!applyRes.ok) {
    return { ok: false, message: applyRes.error.message };
  }

  let spawnedRecurring = false;
  if (!wasDone && targetDone && task.recurrence) {
    spawnedRecurring = await spawnNextRecurrence(
      task,
      statuses,
      params.todayISO ?? getTodayISODate()
    );
  }

  return {
    ok: true,
    moved: true,
    statusChanged: drop.statusChanged,
    spawnedRecurring,
  };
}
