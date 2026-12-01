import { describe, expect, it } from "vitest";
import { durationExercise, loadExercise } from "@/testing/exerciseFixtures";
import { formatWorkoutSummary } from "./formatWorkoutSummary";
import { indexExercisesById } from "./resolveWorkoutItems";

const bench = loadExercise("Bench press");
const squat = loadExercise("Squat");
const running = durationExercise("Running");
const byId = indexExercisesById([bench, squat, running]);

describe("formatWorkoutSummary (criterion 3)", () => {
  it("lists the count and names in workout order", () => {
    const items = [bench, squat, running].map((e) => ({ exerciseId: e.id }));

    expect(formatWorkoutSummary(items, byId)).toBe(
      "3 exercises · Bench press, Squat, Running",
    );
  });

  it("uses the singular for one exercise", () => {
    expect(formatWorkoutSummary([{ exerciseId: bench.id }], byId)).toBe(
      "1 exercise · Bench press",
    );
  });

  it("shows Missing exercise in place of a deleted one (criterion 20)", () => {
    const items = [{ exerciseId: bench.id }, { exerciseId: "gone" }];

    expect(formatWorkoutSummary(items, byId)).toBe(
      "2 exercises · Bench press, Missing exercise",
    );
  });

  it("shows only the count for an empty item list", () => {
    expect(formatWorkoutSummary([], byId)).toBe("0 exercises");
  });

  it("does not include planned sets (criterion 10)", () => {
    const items = [{ exerciseId: bench.id, plannedSets: 5 }];

    expect(formatWorkoutSummary(items, byId)).not.toMatch(/sets?/);
  });
});
