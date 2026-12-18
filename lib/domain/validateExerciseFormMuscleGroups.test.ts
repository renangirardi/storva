import { describe, expect, it } from "vitest";
import { loadExercise, validLoadFormValues } from "@/testing/exerciseFixtures";
import { EXERCISE_MESSAGES } from "./exercise";
import {
  exerciseToFormValues,
  firstInvalidField,
  validateExerciseForm,
} from "./validateExerciseForm";

describe("the muscle groups of the exercise form (exercise-muscle-groups)", () => {
  it("asks for at least one muscle group and saves nothing without", () => {
    const result = validateExerciseForm(
      validLoadFormValues({ muscleGroupIds: [] }),
      { existing: [] },
    );

    expect(result).toEqual({
      ok: false,
      errors: {
        muscleGroups: { message: EXERCISE_MESSAGES.muscleGroupsRequired },
      },
    });
  });

  it("checks the stored muscle groups, and none for an exercise stored without the field", () => {
    expect(
      exerciseToFormValues(
        loadExercise("Bench press", { muscleGroupIds: ["a", "b"] }),
      ).muscleGroupIds,
    ).toEqual(["a", "b"]);
    expect(
      exerciseToFormValues(loadExercise("Bench press")).muscleGroupIds,
    ).toEqual([]);
  });

  it("puts the muscle groups after every other field", () => {
    expect(
      firstInvalidField({
        muscleGroups: { message: "x" },
        rest: { message: "x" },
      }),
    ).toBe("rest");
    expect(firstInvalidField({ muscleGroups: { message: "x" } })).toBe(
      "muscleGroups",
    );
  });
});
