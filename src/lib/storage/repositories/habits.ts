import { getOrbitoDb } from "@/lib/storage/db";
import { err, ok, runStorageOp, type StorageResult } from "@/lib/storage/errors";
import { createId } from "@/lib/utils/id";
import {
  habitCompletionSchema,
  habitSchema,
} from "@/lib/validation/schemas";
import type { Habit, HabitCompletion, ISODateString } from "@/types/domain";

export type CreateHabitInput = Omit<Habit, "id" | "createdAt" | "updatedAt">;
export type UpdateHabitInput = Partial<
  Omit<Habit, "id" | "createdAt" | "updatedAt">
>;

export const habitsRepository = {
  async getAll(): Promise<StorageResult<Habit[]>> {
    return runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.habits.orderBy("createdAt").toArray();
    });
  },

  async getById(id: string): Promise<StorageResult<Habit>> {
    const dbResult = await runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.habits.get(id);
    });
    if (!dbResult.ok) return dbResult;
    if (!dbResult.data) {
      return err("NOT_FOUND", `Habit "${id}" was not found.`);
    }
    return ok(dbResult.data);
  },

  async create(input: CreateHabitInput): Promise<StorageResult<Habit>> {
    const now = new Date().toISOString();
    const candidate: Habit = {
      ...input,
      id: createId(),
      createdAt: now,
      updatedAt: now,
    };

    const parsed = habitSchema.safeParse(candidate);
    if (!parsed.success) {
      return err("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid habit data.");
    }

    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.habits.add(parsed.data);
      return parsed.data;
    });
  },

  async update(
    id: string,
    changes: UpdateHabitInput
  ): Promise<StorageResult<Habit>> {
    const existingResult = await this.getById(id);
    if (!existingResult.ok) return existingResult;

    const existing = existingResult.data;
    const updated: Habit = {
      ...existing,
      ...changes,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    const parsed = habitSchema.safeParse(updated);
    if (!parsed.success) {
      return err("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid habit update.");
    }

    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.habits.put(parsed.data);
      return parsed.data;
    });
  },

  async delete(id: string): Promise<StorageResult<void>> {
    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.transaction("rw", db.habits, db.habitCompletions, async () => {
        await db.habitCompletions.where("habitId").equals(id).delete();
        await db.habits.delete(id);
      });
    });
  },

  async getAllCompletions(): Promise<StorageResult<HabitCompletion[]>> {
    return runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.habitCompletions.toArray();
    });
  },

  async toggleCompletion(
    habitId: string,
    date: ISODateString
  ): Promise<StorageResult<{ completed: boolean; completion?: HabitCompletion }>> {
    return runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.transaction("rw", db.habitCompletions, async () => {
        const existing = await db.habitCompletions
          .where("[habitId+date]")
          .equals([habitId, date])
          .toArray();

        if (existing.length > 0) {
          await db.habitCompletions.bulkDelete(existing.map((c) => c.id));
          return { completed: false };
        }

        const record: HabitCompletion = {
          id: createId(),
          habitId,
          date,
          completedAt: new Date().toISOString(),
        };

        const validated = habitCompletionSchema.parse(record);
        await db.habitCompletions.add(validated);
        return { completed: true, completion: validated };
      });
    });
  },
};
