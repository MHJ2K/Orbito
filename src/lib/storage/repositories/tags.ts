import { getOrbitoDb } from "@/lib/storage/db";
import { err, runStorageOp, type StorageResult } from "@/lib/storage/errors";
import { createId } from "@/lib/utils/id";
import { tagSchema } from "@/lib/validation/schemas";
import type { AccentColor, Tag } from "@/types/domain";

export const tagsRepository = {
  async getAll(): Promise<StorageResult<Tag[]>> {
    return runStorageOp(async () => {
      const db = getOrbitoDb();
      return db.tags.orderBy("name").toArray();
    });
  },

  async create(name: string, color: AccentColor = "slate"): Promise<StorageResult<Tag>> {
    const normalized = name.trim();
    const candidate: Tag = {
      id: createId(),
      name: normalized,
      color,
      createdAt: new Date().toISOString(),
    };

    const parsed = tagSchema.safeParse(candidate);
    if (!parsed.success) {
      return err(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid tag name."
      );
    }

    return runStorageOp(async () => {
      const db = getOrbitoDb();
      const existing = await db.tags.where("name").equals(normalized).first();
      if (existing) {
        return existing;
      }
      await db.tags.add(parsed.data);
      return parsed.data;
    });
  },

  async delete(id: string): Promise<StorageResult<void>> {
    return runStorageOp(async () => {
      const db = getOrbitoDb();
      await db.tags.delete(id);
    });
  },
};
