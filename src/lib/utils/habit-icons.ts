export const HABIT_ICON_KEYS = [
  "target",
  "book",
  "droplet",
  "activity",
  "moon",
  "sunrise",
  "heart",
  "penLine",
] as const;

export type HabitIconKey = (typeof HABIT_ICON_KEYS)[number];

const HABIT_ICON_KEY_SET = new Set<string>(HABIT_ICON_KEYS);

export function isHabitIconKey(value: string): value is HabitIconKey {
  return HABIT_ICON_KEY_SET.has(value);
}
