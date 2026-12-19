import { getOrbitoDb } from "@/lib/storage/db";
import { err, ok, runStorageOp, type StorageResult } from "@/lib/storage/errors";
import { createId } from "@/lib/utils/id";
import { calendarEventSchema } from "@/lib/validation/schemas";
import type { CalendarEvent } from "@/types/domain";

export type CreateCalendarEventInput = Omit<
  CalendarEvent,
  "id" | "createdAt" | "updatedAt"
>;
export type UpdateCalendarEventInput = Partial<
  Omit<CalendarEvent, "id" | "createdAt" | "updatedAt">
>;

export const calendarRepository = {
  async getAll(): Promise<StorageResult<CalendarEvent[]>> {
    return runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.calendarEvents.orderBy("startDate").toArray();
    });
  },

  async getById(id: string): Promise<StorageResult<CalendarEvent>> {
    const dbResult = await runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.calendarEvents.get(id);
    });
    if (!dbResult.ok) return dbResult;
    if (!dbResult.data) {
      return err("NOT_FOUND", `Calendar event "${id}" was not found.`);
    }
    return ok(dbResult.data);
  },

  async create(
    input: CreateCalendarEventInput
  ): Promise<StorageResult<CalendarEvent>> {
    const now = new Date().toISOString();
    const candidate: CalendarEvent = {
      ...input,
      id: createId(),
      createdAt: now,
      updatedAt: now,
    };

    const parsed = calendarEventSchema.safeParse(candidate);
    if (!parsed.success) {
      return err(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid calendar event data."
      );
    }

    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.calendarEvents.add(parsed.data);
      return parsed.data;
    });
  },

  async update(
    id: string,
    changes: UpdateCalendarEventInput
  ): Promise<StorageResult<CalendarEvent>> {
    const existingResult = await this.getById(id);
    if (!existingResult.ok) return existingResult;

    const existing = existingResult.data;
    const updated: CalendarEvent = {
      ...existing,
      ...changes,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    const parsed = calendarEventSchema.safeParse(updated);
    if (!parsed.success) {
      return err(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid calendar event update."
      );
    }

    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.calendarEvents.put(parsed.data);
      return parsed.data;
    });
  },

  async delete(id: string): Promise<StorageResult<void>> {
    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.calendarEvents.delete(id);
    });
  },

  /** Restores a previously deleted snapshot without changing its identifiers or timestamps. */
  async restore(event: CalendarEvent): Promise<StorageResult<CalendarEvent>> {
    const parsed = calendarEventSchema.safeParse(event);
    if (!parsed.success) {
      return err(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid calendar event data."
      );
    }

    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.calendarEvents.put(parsed.data);
      return parsed.data;
    });
  },
};
