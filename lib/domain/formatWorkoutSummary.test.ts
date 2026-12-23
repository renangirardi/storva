import { describe, expect, it } from "vitest";
import { durationExercise, loadExercise } from "@/testing/exerciseFixtures";
import { formatWorkoutSummary, workoutRowLabel } from "./formatWorkoutSummary";
import { indexExercisesById } from "./resolveWorkoutItems";

const bench = loadExercise("Bench press");
const squat = loadExercise("Squat");
const running = durationExercise("Running");
const byId = indexExercisesById([bench, squat, running]);

describe("formatWorkoutSummary (criterion 3)", () => {
  it("lists the count and names in workout order", () => {
    const items = [bench, squat, running].map((e) => ({ exerciseId: e.id }));

    expect(formatWorkoutSummary(items, byId, new Set())).toBe(
      "3 exercises · Bench press, Squat, Running",
    );
  });

  it("uses the singular for one exercise", () => {
    expect(
      formatWorkoutSummary([{ exerciseId: bench.id }], byId, new Set()),
    ).toBe("1 exercise · Bench press");
  });

  it("shows Missing exercise in place of a deleted one (criterion 20)", () => {
    const items = [{ exerciseId: bench.id }, { exerciseId: "gone" }];

    expect(formatWorkoutSummary(items, byId, new Set())).toBe(
      "2 exercises · Bench press, Missing exercise",
    );
  });

  it("shows only the count for an empty item list", () => {
    expect(formatWorkoutSummary([], byId, new Set())).toBe("0 exercises");
  });

  it("does not include planned sets (criterion 10)", () => {
    const items = [{ exerciseId: bench.id, plannedSets: 5 }];

    expect(formatWorkoutSummary(items, byId, new Set())).not.toMatch(/sets?/);
  });
});

describe("unreadable exercises in a workout row", () => {
  const items = ["gone", "damaged", squat.id].map((exerciseId) => ({
    exerciseId,
  }));
  const unreadableIds = new Set(["damaged"]);

  it("tells a deleted exercise and an unreadable one apart", () => {
    expect(formatWorkoutSummary(items, byId, unreadableIds)).toBe(
      "3 exercises · Missing exercise, Unreadable exercise, Squat",
    );
  });

  it("names the row link with the workout's name first", () => {
    expect(
      workoutRowLabel(
        { name: "Push day", items: items.slice(1) },
        { exercisesById: byId, unreadableIds },
      ),
    ).toBe("Push day 2 exercises · Unreadable exercise, Squat");
  });
});
