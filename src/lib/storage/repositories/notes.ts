import { getOrbitoDb } from "@/lib/storage/db";
import { err, ok, runStorageOp, type StorageResult } from "@/lib/storage/errors";
import { createId } from "@/lib/utils/id";
import { noteSchema } from "@/lib/validation/schemas";
import type { Note } from "@/types/domain";

export type CreateNoteInput = Omit<Note, "id" | "createdAt" | "updatedAt">;
export type UpdateNoteInput = Partial<
  Omit<Note, "id" | "createdAt" | "updatedAt">
>;

export const notesRepository = {
  async getAll(): Promise<StorageResult<Note[]>> {
    return runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.notes.orderBy("updatedAt").reverse().toArray();
    });
  },

  async getById(id: string): Promise<StorageResult<Note>> {
    const dbResult = await runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.notes.get(id);
    });
    if (!dbResult.ok) return dbResult;
    if (!dbResult.data) {
      return err("NOT_FOUND", `Note "${id}" was not found.`);
    }
    return ok(dbResult.data);
  },

  async create(input: CreateNoteInput): Promise<StorageResult<Note>> {
    const now = new Date().toISOString();
    const candidate: Note = {
      ...input,
      id: createId(),
      createdAt: now,
      updatedAt: now,
    };

    const parsed = noteSchema.safeParse(candidate);
    if (!parsed.success) {
      return err(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid note data."
      );
    }

    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.notes.add(parsed.data);
      return parsed.data;
    });
  },

  async update(
    id: string,
    changes: UpdateNoteInput
  ): Promise<StorageResult<Note>> {
    const existingResult = await this.getById(id);
    if (!existingResult.ok) return existingResult;

    const existing = existingResult.data;
    const updated: Note = {
      ...existing,
      ...changes,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    const parsed = noteSchema.safeParse(updated);
    if (!parsed.success) {
      return err(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid note update."
      );
    }

    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.notes.put(parsed.data);
      return parsed.data;
    });
  },

  async delete(id: string): Promise<StorageResult<void>> {
    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.notes.delete(id);
    });
  },

  /** Restores a previously deleted snapshot without changing its identifiers or timestamps. */
  async restore(note: Note): Promise<StorageResult<Note>> {
    const parsed = noteSchema.safeParse(note);
    if (!parsed.success) {
      return err(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid note data."
      );
    }

    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.notes.put(parsed.data);
      return parsed.data;
    });
  },
};
