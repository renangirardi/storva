import { describe, expect, it } from "vitest";
import { formatExerciseCount } from "./formatExerciseCount";

describe("formatExerciseCount (home-workout-exercise-count criterion 3)", () => {
  it("uses the singular for 1", () => {
    expect(formatExerciseCount(1)).toBe("1 exercise");
  });

  it("uses the plural for 2", () => {
    expect(formatExerciseCount(2)).toBe("2 exercises");
  });

  it("uses the plural for the 30-item maximum", () => {
    expect(formatExerciseCount(30)).toBe("30 exercises");
  });

  it("uses the plural for 0 (edge case: empty stored items)", () => {
    expect(formatExerciseCount(0)).toBe("0 exercises");
  });
});
