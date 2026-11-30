import { describe, expect, it } from "vitest";
import { formatExerciseSummary } from "./formatExerciseSummary";

describe("formatExerciseSummary (criterion 3)", () => {
  it("formats a load-based exercise", () => {
    expect(
      formatExerciseSummary({
        measurement: { kind: "load", defaultLoadKg: 12.5, defaultReps: 10 },
        defaultRestSec: 90,
      }),
    ).toBe("12.5 kg x 10 reps · rest 90s");
  });

  it("uses the singular for 1 default rep", () => {
    expect(
      formatExerciseSummary({
        measurement: { kind: "load", defaultLoadKg: 20, defaultReps: 1 },
        defaultRestSec: 180,
      }),
    ).toBe("20 kg x 1 rep · rest 180s");
  });

  it("formats a duration-based exercise", () => {
    expect(
      formatExerciseSummary({
        measurement: { kind: "duration", defaultDurationSec: 1800 },
        defaultRestSec: 60,
      }),
    ).toBe("30:00 · rest 60s");
  });

  it("formats a duration of an hour or more as h:mm:ss with a zero rest", () => {
    expect(
      formatExerciseSummary({
        measurement: { kind: "duration", defaultDurationSec: 3900 },
        defaultRestSec: 0,
      }),
    ).toBe("1:05:00 · rest 0s");
  });

  it("shows a bodyweight exercise as 0 kg", () => {
    expect(
      formatExerciseSummary({
        measurement: { kind: "load", defaultLoadKg: 0, defaultReps: 8 },
        defaultRestSec: 90,
      }),
    ).toBe("0 kg x 8 reps · rest 90s");
  });
});
