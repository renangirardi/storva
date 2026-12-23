import { describe, expect, it } from "vitest";
import { loadExercise } from "@/testing/exerciseFixtures";
import {
  exerciseLabel,
  indexExerciseLibrary,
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

  it("is Unreadable exercise for one that can't be read", () => {
    expect(exerciseLabel(undefined, true)).toBe("Unreadable exercise");
  });

  it("prefers the name of a readable exercise", () => {
    expect(exerciseLabel(bench, true)).toBe("Bench press");
  });
});

describe("indexExerciseLibrary", () => {
  it("indexes the readable ones and keeps the keys of the others", () => {
    const lookup = indexExerciseLibrary({
      readable: [bench],
      unreadable: [{ key: squat.id }, { key: 7 }],
    });

    expect(lookup.exercisesById).toEqual(new Map([[bench.id, bench]]));
    expect(lookup.unreadableIds).toEqual(new Set([squat.id, 7]));
  });

  it("is empty for an empty library", () => {
    const lookup = indexExerciseLibrary({ readable: [], unreadable: [] });

    expect(lookup.exercisesById.size).toBe(0);
    expect(lookup.unreadableIds.size).toBe(0);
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
