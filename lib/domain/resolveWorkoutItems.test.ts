import { describe, expect, it } from "vitest";
import { loadExercise } from "@/testing/exerciseFixtures";
import {
  exerciseLabel,
  indexExercisesById,
  missingExerciseIds,
  MISSING_EXERCISE_LABEL,
  resolveWorkoutItems,
} from "./resolveWorkoutItems";

const bench = loadExercise("Bench press");
const squat = loadExercise("Squat");
const byId = indexExercisesById([bench, squat]);

describe("resolveWorkoutItems", () => {
  it("pairs items with their exercises in workout order", () => {
    const items = [{ exerciseId: squat.id }, { exerciseId: bench.id }];

    expect(resolveWorkoutItems(items, byId)).toEqual([
      { item: items[0], exercise: squat },
      { item: items[1], exercise: bench },
    ]);
  });

  it("leaves the exercise undefined when it no longer exists (criterion 20)", () => {
    const items = [{ exerciseId: "gone" }];

    expect(resolveWorkoutItems(items, byId)).toEqual([
      { item: items[0], exercise: undefined },
    ]);
  });
});

describe("exerciseLabel", () => {
  it("is the exercise name", () => {
    expect(exerciseLabel(bench)).toBe("Bench press");
  });

  it("is Missing exercise for a missing one", () => {
    expect(exerciseLabel(undefined)).toBe(MISSING_EXERCISE_LABEL);
  });
});

describe("missingExerciseIds", () => {
  it("lists the ids with no exercise, in order", () => {
    expect(
      missingExerciseIds(
        [{ exerciseId: "x" }, { exerciseId: bench.id }, { exerciseId: "y" }],
        byId,
      ),
    ).toEqual(["x", "y"]);
  });

  it("is empty when every exercise exists", () => {
    expect(missingExerciseIds([{ exerciseId: bench.id }], byId)).toEqual([]);
  });
});
