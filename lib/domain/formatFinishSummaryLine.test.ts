import { describe, expect, it } from "vitest";
import { formatFinishSummaryLine } from "./formatFinishSummaryLine";

describe("formatFinishSummaryLine (scope item 8, criteria 17 and 18)", () => {
  it("shows the defaults after the finish for an updated exercise", () => {
    expect(
      formatFinishSummaryLine({
        exerciseName: "Bench press",
        status: "updated",
        defaults: {
          measurement: { kind: "load", defaultLoadKg: 12, defaultReps: 8 },
          defaultRestSec: 120,
        },
      }),
    ).toBe("Bench press: 12 kg x 8 reps · rest 120s");
  });

  it("shows a duration exercise's defaults", () => {
    expect(
      formatFinishSummaryLine({
        exerciseName: "Running",
        status: "updated",
        defaults: {
          measurement: { kind: "duration", defaultDurationSec: 1800 },
          defaultRestSec: 60,
        },
      }),
    ).toBe("Running: 30:00 · rest 60s");
  });

  it.each([
    ["no-done-sets", "Running: no sets done, defaults unchanged"],
    [
      "missing-exercise",
      "Running: exercise no longer exists, defaults unchanged",
    ],
    ["kind-changed", "Running: exercise type changed, defaults unchanged"],
  ] as const)("explains %s", (status, line) => {
    expect(formatFinishSummaryLine({ exerciseName: "Running", status })).toBe(
      line,
    );
  });

  it("says the exercise can't be read, ending with a period (unreadable-exercise-at-finish scope item 4)", () => {
    expect(
      formatFinishSummaryLine({
        exerciseName: "Bench press",
        status: "unreadable-exercise",
      }),
    ).toBe("Bench press: defaults not updated, the exercise can't be read.");
  });
});
