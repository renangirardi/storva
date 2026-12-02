import { describe, expect, it } from "vitest";
import {
  EXERCISE_MESSAGES,
  exerciseInputSchema,
  exerciseSchema,
  normalizeExerciseName,
  type ExerciseInput,
} from "./exercise";

function loadInput(
  defaultLoadKg: number,
  defaultReps = 10,
  defaultRestSec = 90,
): unknown {
  return {
    name: "Bench press",
    measurement: { kind: "load", defaultLoadKg, defaultReps },
    defaultRestSec,
  };
}

function durationInput(
  defaultDurationSec: number,
  defaultRestSec = 60,
): unknown {
  return {
    name: "Running",
    measurement: { kind: "duration", defaultDurationSec },
    defaultRestSec,
  };
}

/** The messages of every issue, so a failure shows which rule fired. */
function issueMessages(input: unknown): string[] {
  const result = exerciseInputSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => i.message);
}

describe("normalizeExerciseName", () => {
  it("trims leading and trailing whitespace and collapses internal runs", () => {
    expect(normalizeExerciseName("  Bench   press  ")).toBe("Bench press");
  });

  it("collapses tabs and newlines to one space", () => {
    expect(normalizeExerciseName("Bench\t\n press")).toBe("Bench press");
  });

  it("turns a whitespace-only name into an empty string", () => {
    expect(normalizeExerciseName("   ")).toBe("");
  });
});

describe("exerciseInputSchema", () => {
  it("accepts a valid load-based exercise", () => {
    expect(exerciseInputSchema.safeParse(loadInput(12.5)).success).toBe(true);
  });

  it("accepts a valid duration-based exercise", () => {
    expect(exerciseInputSchema.safeParse(durationInput(1800)).success).toBe(
      true,
    );
  });

  it("stores the normalised name (criterion 10)", () => {
    const parsed = exerciseInputSchema.parse({
      ...(loadInput(10) as ExerciseInput),
      name: "  Bench   press  ",
    });

    expect(parsed.name).toBe("Bench press");
  });

  describe("rejects out-of-range values called directly, not only through the form (criterion 14)", () => {
    it.each([
      ["load -1", loadInput(-1), EXERCISE_MESSAGES.loadRange],
      ["load 500.25", loadInput(500.25), EXERCISE_MESSAGES.loadRange],
      ["load 10.1", loadInput(10.1), EXERCISE_MESSAGES.loadStep],
      ["load NaN", loadInput(Number.NaN), EXERCISE_MESSAGES.loadNotANumber],
      ["reps 0", loadInput(10, 0), EXERCISE_MESSAGES.repsRange],
      ["reps 101", loadInput(10, 101), EXERCISE_MESSAGES.repsRange],
      ["reps 8.5", loadInput(10, 8.5), EXERCISE_MESSAGES.repsRange],
      ["duration 0", durationInput(0), EXERCISE_MESSAGES.durationRange],
      ["duration 14401", durationInput(14401), EXERCISE_MESSAGES.durationRange],
      [
        "duration 1.5",
        durationInput(1.5),
        EXERCISE_MESSAGES.wholeMinutesSeconds,
      ],
      ["rest -1", loadInput(10, 10, -1), EXERCISE_MESSAGES.restRange],
      ["rest 1801", loadInput(10, 10, 1801), EXERCISE_MESSAGES.restRange],
      ["rest 90.5", loadInput(10, 10, 90.5), EXERCISE_MESSAGES.restNotWhole],
    ])("rejects %s", (_label, input, message) => {
      expect(issueMessages(input)).toEqual([message]);
    });

    it("rejects an empty name", () => {
      expect(
        issueMessages({ ...(loadInput(10) as ExerciseInput), name: "   " }),
      ).toEqual([EXERCISE_MESSAGES.nameRequired]);
    });

    it("rejects a 61-character name", () => {
      expect(
        issueMessages({
          ...(loadInput(10) as ExerciseInput),
          name: "a".repeat(61),
        }),
      ).toEqual([EXERCISE_MESSAGES.nameTooLong]);
    });

    it("rejects a value given as a string rather than a number", () => {
      expect(issueMessages(loadInput("10" as unknown as number))).toEqual([
        EXERCISE_MESSAGES.loadNotANumber,
      ]);
    });

    it("rejects Infinity as a load", () => {
      expect(exerciseInputSchema.safeParse(loadInput(Infinity)).success).toBe(
        false,
      );
    });

    it("rejects an unknown measurement kind", () => {
      expect(
        exerciseInputSchema.safeParse({
          name: "Plank",
          measurement: { kind: "distance", defaultDistanceM: 100 },
          defaultRestSec: 60,
        }).success,
      ).toBe(false);
    });

    it("rejects a load-based measurement missing its reps", () => {
      expect(
        exerciseInputSchema.safeParse({
          name: "Bench press",
          measurement: { kind: "load", defaultLoadKg: 10 },
          defaultRestSec: 90,
        }).success,
      ).toBe(false);
    });
  });

  it.each([
    ["load 0", loadInput(0)],
    ["load 500", loadInput(500)],
    ["reps 1", loadInput(10, 1)],
    ["reps 100", loadInput(10, 100)],
    ["duration 1 second", durationInput(1)],
    ["duration 4 hours", durationInput(14400)],
    ["rest 0", loadInput(10, 10, 0)],
    ["rest 1800", loadInput(10, 10, 1800)],
  ])("accepts the boundary value %s (criterion 12)", (_label, input) => {
    expect(issueMessages(input)).toEqual([]);
  });

  it("accepts every 0.25 kg step from 0 to 500 without a floating-point false rejection", () => {
    const rejected: number[] = [];
    for (let quarter = 0; quarter <= 2000; quarter += 1) {
      const kg = quarter * 0.25;
      if (!exerciseInputSchema.safeParse(loadInput(kg)).success) {
        rejected.push(kg);
      }
    }

    expect(rejected).toEqual([]);
  });

  it("counts an emoji as one character for the length limit", () => {
    const sixtyEmoji = "💪".repeat(60);

    expect(
      issueMessages({ ...(loadInput(10) as ExerciseInput), name: sixtyEmoji }),
    ).toEqual([]);
  });

  it("drops fields that do not belong to the chosen kind", () => {
    const parsed = exerciseInputSchema.parse({
      name: "Running",
      measurement: {
        kind: "duration",
        defaultDurationSec: 1800,
        defaultLoadKg: 10,
        defaultReps: 10,
      },
      defaultRestSec: 60,
    });

    expect(parsed.measurement).toEqual({
      kind: "duration",
      defaultDurationSec: 1800,
    });
  });
});

describe("exerciseSchema", () => {
  const stored = {
    ...(loadInput(10) as ExerciseInput),
    id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-02T10:00:00.000Z",
  };

  it("accepts a stored record with a UUID id and ISO 8601 timestamps", () => {
    expect(exerciseSchema.safeParse(stored).success).toBe(true);
  });

  it("rejects an id that is not a UUID", () => {
    expect(exerciseSchema.safeParse({ ...stored, id: "bench" }).success).toBe(
      false,
    );
  });

  it("rejects a timestamp that is not ISO 8601", () => {
    expect(
      exerciseSchema.safeParse({ ...stored, createdAt: "yesterday" }).success,
    ).toBe(false);
  });
});

describe("-0 normalisation in the schema itself (workout-session criterion 21)", () => {
  it.each([
    ["load", loadInput(-0)],
    ["rest", loadInput(10, 10, -0)],
    ["duration rest", durationInput(60, -0)],
  ])("turns -0 %s into 0", (_label, input) => {
    const parsed = exerciseInputSchema.parse(input);
    const values = [
      parsed.defaultRestSec,
      parsed.measurement.kind === "load"
        ? parsed.measurement.defaultLoadKg
        : parsed.measurement.defaultDurationSec,
    ];

    for (const value of values) {
      expect(Object.is(value, -0)).toBe(false);
    }
  });

  it("still rejects -0 reps and a -0 duration as out of range", () => {
    expect(exerciseInputSchema.safeParse(loadInput(10, -0)).success).toBe(
      false,
    );
    expect(exerciseInputSchema.safeParse(durationInput(-0)).success).toBe(
      false,
    );
  });
});
