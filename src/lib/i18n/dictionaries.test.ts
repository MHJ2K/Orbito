import { describe, expect, it } from "vitest";
import { enDictionary } from "@/lib/i18n/dictionaries/en";
import { faDictionary } from "@/lib/i18n/dictionaries/fa";

function collectLeafKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      keys.push(...collectLeafKeys(value as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

function collectNonEmptyValues(
  obj: Record<string, unknown>,
  prefix = ""
): Array<{ path: string; value: string }> {
  const entries: Array<{ path: string; value: string }> = [];
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      entries.push(
        ...collectNonEmptyValues(value as Record<string, unknown>, path)
      );
    } else {
      entries.push({ path, value: String(value) });
    }
  }
  return entries;
}

describe("Localization dictionaries", () => {
  it("has exact key parity between English and Persian dictionaries", () => {
    const enKeys = collectLeafKeys(enDictionary as unknown as Record<string, unknown>);
    const faKeys = collectLeafKeys(faDictionary as unknown as Record<string, unknown>);
    expect(faKeys).toEqual(enKeys);
  });

  it("has non-empty translations for all English and Persian keys", () => {
    const enValues = collectNonEmptyValues(
      enDictionary as unknown as Record<string, unknown>
    );
    const faValues = collectNonEmptyValues(
      faDictionary as unknown as Record<string, unknown>
    );

    for (const item of enValues) {
      expect(item.value.trim().length, `Missing EN value at ${item.path}`).toBeGreaterThan(0);
    }
    for (const item of faValues) {
      expect(item.value.trim().length, `Missing FA value at ${item.path}`).toBeGreaterThan(0);
    }
  });
});
