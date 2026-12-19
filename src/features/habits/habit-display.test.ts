import { describe, expect, it } from "vitest";
import { formatHabitFrequency } from "@/features/habits/habit-display";
import { enDictionary } from "@/lib/i18n/dictionaries/en";
import { faDictionary } from "@/lib/i18n/dictionaries/fa";

describe("formatHabitFrequency", () => {
  it("formats daily and weekly-target frequencies using locale-aware numbers", () => {
    expect(
      formatHabitFrequency(
        { frequency: { type: "daily" } },
        enDictionary,
        "en"
      )
    ).toBe("Every day");
    expect(
      formatHabitFrequency(
        { frequency: { type: "daily" } },
        faDictionary,
        "fa"
      )
    ).toBe("هر روز");

    expect(
      formatHabitFrequency(
        { frequency: { type: "weekly_target", targetPerWeek: 3 } },
        enDictionary,
        "en"
      )
    ).toBe("Weekly target: 3 days");
    expect(
      formatHabitFrequency(
        { frequency: { type: "weekly_target", targetPerWeek: 4 } },
        faDictionary,
        "fa"
      )
    ).toBe("هدف هفتگی: ۴ روز");
  });

  it("orders weekday labels by the active locale's week start", () => {
    const frequency = {
      type: "weekdays" as const,
      weekdays: [0, 1, 3, 5, 6],
    };

    expect(formatHabitFrequency({ frequency }, enDictionary, "en")).toBe(
      "Every Sun, Mon, Wed, Fri, Sat"
    );
    expect(formatHabitFrequency({ frequency }, faDictionary, "fa")).toBe(
      "روزهای ش، ی، د، چ، ج"
    );
  });
});
