import { describe, expect, it } from "vitest";
import {
  buildStatusMap,
  canDeleteStatus,
  createDefaultStatuses,
  getDefaultStatusId,
  getDoneStatusId,
  getReopenStatusId,
  getScopeStatuses,
  getStatusDeleteDestinations,
  getStatusDisplayName,
  getStatusKind,
  getStatusMoveDelta,
  isTaskDone,
  mapStatusIdToScope,
  moveStatusInOrder,
  resolveStatusIdForKind,
  type TaskStatusMap,
} from "@/features/tasks/task-status-logic";
import type { TaskStatus, TaskStatusKind } from "@/types/domain";

const COPY: Record<TaskStatusKind, string> = {
  todo: "انجام‌نشده",
  in_progress: "در حال انجام",
  done: "انجام‌شده",
};

function customStatus(overrides: Partial<TaskStatus>): TaskStatus {
  const now = "2026-12-18T10:00:00.000Z";
  return {
    id: "custom",
    projectId: "project-1",
    preset: null,
    name: "Custom",
    color: "violet",
    kind: "in_progress",
    order: 3,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("Task status logic", () => {
  it("seeds localized-preset defaults with deterministic workspace and project ids", () => {
    const workspace = createDefaultStatuses(null);
    expect(workspace.map((status) => status.id)).toEqual([
      "todo",
      "in_progress",
      "done",
    ]);
    expect(workspace.map((status) => status.kind)).toEqual([
      "todo",
      "in_progress",
      "done",
    ]);
    expect(workspace.map((status) => status.order)).toEqual([0, 1, 2]);
    expect(workspace.every((status) => status.projectId === null)).toBe(true);
    expect(workspace.every((status) => status.preset === status.kind)).toBe(
      true
    );

    const project = createDefaultStatuses("project-1");
    expect(project.map((status) => status.id)).toEqual([
      getDefaultStatusId("project-1", "todo"),
      getDefaultStatusId("project-1", "in_progress"),
      getDefaultStatusId("project-1", "done"),
    ]);
    expect(project.every((status) => status.projectId === "project-1")).toBe(
      true
    );
  });

  it("localizes preset names while keeping custom names as typed", () => {
    const defaults = createDefaultStatuses(null);
    expect(getStatusDisplayName(defaults[0]!, COPY)).toBe("انجام‌نشده");
    expect(
      getStatusDisplayName(customStatus({ name: "Review" }), COPY)
    ).toBe("Review");
  });

  it("resolves task completion through the status map instead of a hardcoded id", () => {
    const statuses: TaskStatus[] = [
      ...createDefaultStatuses("project-1"),
      customStatus({ id: "p1-done", name: "Shipped", kind: "done", order: 3 }),
    ];
    const map: TaskStatusMap = buildStatusMap(statuses);

    expect(isTaskDone({ status: "p1-done" }, map)).toBe(true);
    expect(
      isTaskDone({ status: getDefaultStatusId("project-1", "todo") }, map)
    ).toBe(false);

    // Unknown or legacy ids still resolve sensibly for pre-migration data.
    expect(isTaskDone({ status: "done" }, map)).toBe(true);
    expect(isTaskDone({ status: "mystery" }, map)).toBe(false);
    expect(getStatusKind("in_progress", map)).toBe("in_progress");
  });

  it("finds the best status in a scope for a semantic stage", () => {
    const customDone = customStatus({
      id: "p2-done",
      projectId: "project-2",
      name: "Published",
      kind: "done",
      order: 2,
    });
    const review = customStatus({
      id: "p2-review",
      projectId: "project-2",
      name: "Review",
      kind: "in_progress",
      order: 1,
    });
    const backlog = customStatus({
      id: "p2-backlog",
      projectId: "project-2",
      name: "Backlog",
      kind: "todo",
      order: 0,
    });
    const statuses = [customDone, review, backlog];

    expect(resolveStatusIdForKind(statuses, "project-2", "done")).toBe(
      "p2-done"
    );
    expect(resolveStatusIdForKind(statuses, "project-2", "in_progress")).toBe(
      "p2-review"
    );
    expect(getDoneStatusId(statuses, "project-2")).toBe("p2-done");
    expect(getReopenStatusId(statuses, "project-2")).toBe("p2-backlog");
    expect(getScopeStatuses(statuses, "project-2").map((s) => s.id)).toEqual([
      "p2-backlog",
      "p2-review",
      "p2-done",
    ]);
  });

  it("remaps statuses across project scopes by semantic stage", () => {
    const statuses: TaskStatus[] = [
      ...createDefaultStatuses(null),
      ...createDefaultStatuses("project-1"),
      customStatus({
        id: "p2-done",
        projectId: "project-2",
        name: "Published",
        kind: "done",
        order: 2,
      }),
      customStatus({
        id: "p2-review",
        projectId: "project-2",
        name: "Review",
        kind: "in_progress",
        order: 1,
      }),
      customStatus({
        id: "p2-backlog",
        projectId: "project-2",
        name: "Backlog",
        kind: "todo",
        order: 0,
      }),
    ];

    expect(mapStatusIdToScope(statuses, "done", "project-2")).toBe("p2-done");
    expect(
      mapStatusIdToScope(
        statuses,
        getDefaultStatusId("project-1", "in_progress"),
        "project-2"
      )
    ).toBe("p2-review");
    // A project without an in-progress stage falls back to its first open column.
    const minimalPipeline = [
      ...statuses,
      customStatus({
        id: "p4-open",
        projectId: "project-4",
        name: "Open",
        kind: "todo",
        order: 0,
      }),
      customStatus({
        id: "p4-closed",
        projectId: "project-4",
        name: "Closed",
        kind: "done",
        order: 1,
      }),
    ];
    expect(mapStatusIdToScope(minimalPipeline, "in_progress", "project-4")).toBe(
      "p4-open"
    );
  });

  it("moves columns within bounds and mirrors visual direction for RTL", () => {
    const statuses = createDefaultStatuses("project-1");
    expect(moveStatusInOrder(statuses, statuses[1]!.id, -1)).toEqual([
      statuses[1]!.id,
      statuses[0]!.id,
      statuses[2]!.id,
    ]);
    expect(moveStatusInOrder(statuses, statuses[2]!.id, 1)).toBeNull();
    expect(moveStatusInOrder(statuses, statuses[0]!.id, -1)).toBeNull();

    expect(getStatusMoveDelta("left", "ltr")).toBe(-1);
    expect(getStatusMoveDelta("right", "ltr")).toBe(1);
    expect(getStatusMoveDelta("left", "rtl")).toBe(1);
    expect(getStatusMoveDelta("right", "rtl")).toBe(-1);
  });

  it("enforces deletion invariants and ordered destination options", () => {
    const statuses = createDefaultStatuses("project-1");
    expect(canDeleteStatus(statuses, statuses[0]!.id)).toBe(true);
    expect(canDeleteStatus(statuses.slice(0, 2), statuses[0]!.id)).toBe(false);

    const withExtra = [
      ...statuses,
      customStatus({
        id: "p1-review",
        projectId: "project-1",
        name: "Review",
        order: 3,
      }),
    ];
    expect(canDeleteStatus(withExtra, "p1-review")).toBe(true);
    expect(canDeleteStatus(withExtra, "missing")).toBe(false);
    expect(
      getStatusDeleteDestinations(withExtra, "p1-review").map((s) => s.id)
    ).toEqual(statuses.map((s) => s.id));
  });
});
