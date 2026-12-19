import { getWeekdayOrder } from "@/features/calendar/calendar-logic";
import { formatMessage, formatNumber } from "@/lib/i18n/formatters";
import type { TranslationDictionary } from "@/lib/i18n/types";
import type { Habit, Locale } from "@/types/domain";

/** Formats a habit schedule using the active locale's numbering, weekday order, and list separator. */
export function formatHabitFrequency(
  habit: Pick<Habit, "frequency">,
  dictionary: TranslationDictionary,
  locale: Locale
): string {
  const copy = dictionary.pages.habits;
  const frequency = habit.frequency;

  if (frequency.type === "daily") {
    return copy.frequencyEveryDay;
  }

  if (frequency.type === "weekly_target") {
    return formatMessage(copy.frequencyWeeklyTarget, {
      count: formatNumber(frequency.targetPerWeek, locale),
    });
  }

  const localeOrder = getWeekdayOrder(locale);
  const selected = new Set(frequency.weekdays);
  const orderedDays = [
    ...localeOrder.filter((day) => selected.has(day)),
    ...Array.from(selected)
      .filter((day) => !localeOrder.includes(day))
      .sort((a, b) => a - b),
  ];

  const dayLabels = orderedDays.map(
    (day) => dictionary.pages.tasks.weekdayShort[day] ?? String(day)
  );

  return formatMessage(copy.frequencyWeekdays, {
    days: dayLabels.join(locale === "fa" ? "، " : ", "),
  });
}
