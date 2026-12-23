import { describe, expect, it } from "vitest";
import type { Exercise } from "@/lib/domain/exercise";
import { durationExercise, loadExercise } from "@/testing/exerciseFixtures";
import { exerciseToFormValues } from "./validateExerciseForm";

// Feature: unreadable-exercise-editing, scope item 8.
const stored = (exercise: Exercise, muscleGroupIds: unknown) =>
  ({ ...exercise, muscleGroupIds }) as Exercise;

describe.each([
  ["load", loadExercise("Bench press")],
  ["duration", durationExercise("Plank")],
])("exerciseToFormValues of a %s exercise", (_kind, exercise) => {
  it.each([
    ["a number", 5],
    ["an object", {}],
    ["true", true],
    ["a text", "group-1"],
    ["null", null],
  ])("checks no group when the stored ids are %s", (_label, ids) => {
    expect(exerciseToFormValues(stored(exercise, ids)).muscleGroupIds).toEqual(
      [],
    );
  });

  it("counts a repeated id once, keeping the order", () => {
    expect(
      exerciseToFormValues(stored(exercise, ["a", "b", "a"])).muscleGroupIds,
    ).toEqual(["a", "b"]);
  });
});
