export const COLUMN_DROPPABLE_PREFIX = "column:";

export function getColumnDroppableId(statusId: string): string {
  return `${COLUMN_DROPPABLE_PREFIX}${statusId}`;
}

export function isColumnDroppableId(id: string | number): boolean {
  return typeof id === "string" && id.startsWith(COLUMN_DROPPABLE_PREFIX);
}

export function parseColumnDroppableId(id: string): string {
  return id.slice(COLUMN_DROPPABLE_PREFIX.length);
}

export type BoardDropData =
  | { type: "task"; statusId: string }
  | { type: "column"; statusId: string };
