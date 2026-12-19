import type {
  AccentColor,
  Direction,
  ISOTimestamp,
  Task,
  TaskStatus,
  TaskStatusKind,
  TaskStatusPreset,
} from "@/types/domain";

export const DEFAULT_STATUS_PRESETS: readonly TaskStatusPreset[] = [
  "todo",
  "in_progress",
  "done",
];

export const DEFAULT_STATUS_COLORS: Record<TaskStatusKind, AccentColor> = {
  todo: "slate",
  in_progress: "amber",
  done: "emerald",
};

/** Stored fallback names; preset statuses display localized dictionary labels instead. */
export const DEFAULT_STATUS_NAMES: Record<TaskStatusKind, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export const MIN_STATUS_COUNT = 2;

const FALLBACK_TIMESTAMP: ISOTimestamp = "1970-01-01T00:00:00.000Z";

export type TaskStatusMap = ReadonlyMap<string, TaskStatus>;

/**
 * Workspace defaults keep the historical ids (`todo`, `in_progress`, `done`)
 * so tasks created before custom statuses existed remain valid. Project
 * statuses use a project-scoped id to stay unique across boards.
 */
export function getDefaultStatusId(
  projectId: string | null,
  preset: TaskStatusPreset
): string {
  return projectId ? `${projectId}:${preset}` : preset;
}

export function createDefaultStatuses(
  projectId: string | null,
  now: ISOTimestamp = FALLBACK_TIMESTAMP,
  names: Record<TaskStatusKind, string> = DEFAULT_STATUS_NAMES
): TaskStatus[] {
  return DEFAULT_STATUS_PRESETS.map((preset, index) => ({
    id: getDefaultStatusId(projectId, preset),
    projectId,
    preset,
    name: names[preset],
    color: DEFAULT_STATUS_COLORS[preset],
    kind: preset,
    order: index,
    createdAt: now,
    updatedAt: now,
  }));
}

export function buildStatusMap(
  statuses: readonly TaskStatus[]
): TaskStatusMap {
  const map = new Map<string, TaskStatus>();
  for (const status of statuses) {
    map.set(status.id, status);
  }
  return map;
}

export function isLegacyTaskStatus(value: string): value is TaskStatusKind {
  return value === "todo" || value === "in_progress" || value === "done";
}

export function getLegacyStatusKind(statusId: string): TaskStatusKind {
  if (isLegacyTaskStatus(statusId)) return statusId;
  return "todo";
}

export function getStatusKind(
  statusId: string,
  statusMap?: TaskStatusMap
): TaskStatusKind {
  const resolved = statusMap?.get(statusId);
  if (resolved) return resolved.kind;
  return getLegacyStatusKind(statusId);
}

export function isTaskDone(
  task: Pick<Task, "status">,
  statusMap?: TaskStatusMap
): boolean {
  return getStatusKind(task.status, statusMap) === "done";
}

/** Resolves a task's status, synthesizing a legacy fallback when the record is missing. */
export function getTaskStatus(
  task: Pick<Task, "status">,
  statusMap?: TaskStatusMap
): TaskStatus {
  const resolved = statusMap?.get(task.status);
  if (resolved) return resolved;

  if (isLegacyTaskStatus(task.status)) {
    return {
      id: task.status,
      projectId: null,
      preset: task.status,
      name: DEFAULT_STATUS_NAMES[task.status],
      color: DEFAULT_STATUS_COLORS[task.status],
      kind: task.status,
      order: 0,
      createdAt: FALLBACK_TIMESTAMP,
      updatedAt: FALLBACK_TIMESTAMP,
    };
  }

  return {
    id: task.status,
    projectId: null,
    preset: null,
    name: task.status,
    color: "slate",
    kind: "todo",
    order: 0,
    createdAt: FALLBACK_TIMESTAMP,
    updatedAt: FALLBACK_TIMESTAMP,
  };
}

export function getScopeStatuses(
  statuses: readonly TaskStatus[],
  projectId: string | null
): TaskStatus[] {
  const scoped = statuses
    .filter((status) => status.projectId === projectId)
    .sort((a, b) => a.order - b.order);
  return scoped.length > 0 ? scoped : createDefaultStatuses(projectId);
}

export function getTaskScopeStatuses(
  statuses: readonly TaskStatus[],
  task: Pick<Task, "projectId">
): TaskStatus[] {
  return getScopeStatuses(statuses, task.projectId);
}

export function getStatusDisplayName(
  status: Pick<TaskStatus, "preset" | "name">,
  taskStatusCopy: Record<TaskStatusKind, string>
): string {
  return status.preset ? taskStatusCopy[status.preset] : status.name;
}

/** Finds the status in a scope that best represents the requested semantic stage. */
export function findStatusForKind(
  statuses: readonly TaskStatus[],
  projectId: string | null,
  kind: TaskStatusKind
): TaskStatus | undefined {
  const scoped = getScopeStatuses(statuses, projectId);
  return (
    scoped.find((status) => status.kind === kind && status.preset === kind) ??
    scoped.find((status) => status.kind === kind)
  );
}

/** Resolves a status id in the target scope for the requested semantic stage. */
export function resolveStatusIdForKind(
  statuses: readonly TaskStatus[],
  projectId: string | null,
  kind: TaskStatusKind
): string {
  const scoped = getScopeStatuses(statuses, projectId);
  const match = findStatusForKind(statuses, projectId, kind);
  if (match) return match.id;

  if (kind === "done") {
    const done =
      scoped.find((status) => status.kind === "done") ??
      scoped[scoped.length - 1];
    return done ? done.id : getDefaultStatusId(projectId, "done");
  }

  const open =
    scoped.find((status) => status.kind === "todo") ??
    scoped.find((status) => status.kind !== "done") ??
    scoped[0];
  return open ? open.id : getDefaultStatusId(projectId, "todo");
}

export function getDoneStatusId(
  statuses: readonly TaskStatus[],
  projectId: string | null
): string {
  return resolveStatusIdForKind(statuses, projectId, "done");
}

export function getReopenStatusId(
  statuses: readonly TaskStatus[],
  projectId: string | null
): string {
  const scoped = getScopeStatuses(statuses, projectId);
  const target =
    scoped.find((status) => status.kind === "todo") ??
    scoped.find((status) => status.kind !== "done") ??
    scoped[0];
  return target ? target.id : getDefaultStatusId(projectId, "todo");
}

/**
 * Remaps a status id from one scope (workspace or another project) to the
 * equivalent stage in the target scope.
 */
export function mapStatusIdToScope(
  statuses: readonly TaskStatus[],
  statusId: string,
  targetProjectId: string | null
): string {
  const statusMap = buildStatusMap(statuses);
  const kind = getStatusKind(statusId, statusMap);
  return resolveStatusIdForKind(statuses, targetProjectId, kind);
}

export function getStatusDeleteDestinations(
  statuses: readonly TaskStatus[],
  statusId: string
): TaskStatus[] {
  return [...statuses]
    .filter((status) => status.id !== statusId)
    .sort((a, b) => a.order - b.order);
}

export function canDeleteStatus(
  statuses: readonly TaskStatus[],
  statusId: string
): boolean {
  return (
    statuses.length > MIN_STATUS_COUNT &&
    statuses.some((status) => status.id === statusId)
  );
}

/**
 * Returns the ordered ids after shifting a status by one slot, or null when
 * the move would leave the current list bounds.
 */
export function moveStatusInOrder(
  statuses: readonly TaskStatus[],
  statusId: string,
  delta: -1 | 1
): string[] | null {
  const ordered = [...statuses].sort((a, b) => a.order - b.order);
  const index = ordered.findIndex((status) => status.id === statusId);
  const targetIndex = index + delta;
  if (index === -1 || targetIndex < 0 || targetIndex >= ordered.length) {
    return null;
  }

  const next = [...ordered];
  const [moved] = next.splice(index, 1);
  if (!moved) return null;
  next.splice(targetIndex, 0, moved);
  return next.map((status) => status.id);
}

/** Converts a visual move direction into an index delta for the given layout direction. */
export function getStatusMoveDelta(
  direction: "left" | "right",
  dir: Direction
): -1 | 1 {
  if (direction === "left") {
    return dir === "rtl" ? 1 : -1;
  }
  return dir === "rtl" ? -1 : 1;
}
