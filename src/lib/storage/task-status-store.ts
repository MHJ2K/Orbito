import { createDefaultStatuses } from "@/features/tasks/task-status-logic";
import type { OrbitoDatabase } from "@/lib/storage/db";
import type { TaskStatus } from "@/types/domain";

export function sortTaskStatuses(statuses: readonly TaskStatus[]): TaskStatus[] {
  return [...statuses].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    const createdDiff = a.createdAt.localeCompare(b.createdAt);
    if (createdDiff !== 0) return createdDiff;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Returns the ordered statuses for a scope, seeding default columns when the
 * scope has none yet. Must run inside a transaction that includes taskStatuses.
 */
export async function ensureTaskStatusScope(
  db: OrbitoDatabase,
  projectId: string | null
): Promise<TaskStatus[]> {
  const statuses = await db.taskStatuses.toArray();
  const scoped = sortTaskStatuses(
    statuses.filter((status) => status.projectId === projectId)
  );
  if (scoped.length > 0) return scoped;

  const defaults = createDefaultStatuses(projectId, new Date().toISOString());
  await db.taskStatuses.bulkPut(defaults);
  return sortTaskStatuses(defaults);
}

/**
 * Seeds defaults for the workspace and every stored project that has no
 * statuses yet. Must run inside a transaction that includes projects and
 * taskStatuses.
 */
export async function ensureAllTaskStatusDefaults(
  db: OrbitoDatabase
): Promise<void> {
  const [projects, statuses] = await Promise.all([
    db.projects.toArray(),
    db.taskStatuses.toArray(),
  ]);

  const scopes = new Set<string | null>(
    statuses.map((status) => status.projectId)
  );
  const now = new Date().toISOString();
  const additions: TaskStatus[] = [];

  if (!scopes.has(null)) {
    additions.push(...createDefaultStatuses(null, now));
  }
  for (const project of projects) {
    if (!scopes.has(project.id)) {
      additions.push(...createDefaultStatuses(project.id, now));
    }
  }

  if (additions.length > 0) {
    await db.taskStatuses.bulkPut(additions);
  }
}
