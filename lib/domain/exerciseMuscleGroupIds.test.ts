import { describe, expect, it } from "vitest";
import { exerciseSchema, exerciseSaveInputSchema } from "./exercise";
import { exerciseMuscleGroups } from "./exerciseMuscleGroups";
import type { MuscleGroup } from "./muscleGroup";
import { loadExercise } from "@/testing/exerciseFixtures";

const PEITO = "00000000-0000-4000-8000-0000000000a1";
const TRICEPS = "00000000-0000-4000-8000-0000000000a2";

function stored(extra: object) {
  return { ...loadExercise("Bench press"), ...extra };
}

function group(id: string, name: string): MuscleGroup {
  return { id, name, createdAt: "2026-12-18T10:00:00.000Z", updatedAt: "" };
}

describe("exerciseSchema muscleGroupIds (exercise-muscle-groups, criterion 1)", () => {
  it.each([
    ["absent", {}],
    ["empty", { muscleGroupIds: [] }],
    ["two ids", { muscleGroupIds: [PEITO, TRICEPS] }],
  ])("accepts a stored exercise with the field %s", (_label, extra) => {
    expect(exerciseSchema.safeParse(stored(extra)).success).toBe(true);
  });

  it.each([
    ["not an array", "Peito"],
    ["not a UUID", ["bench"]],
    ["a repeated id", [PEITO, PEITO]],
  ])("refuses %s", (_label, muscleGroupIds) => {
    expect(exerciseSchema.safeParse(stored({ muscleGroupIds })).success).toBe(
      false,
    );
  });
});

describe("exerciseSaveInputSchema", () => {
  const base = { ...loadExercise("Bench press") };

  it("needs at least one muscle group, with the required message", () => {
    for (const extra of [{}, { muscleGroupIds: [] }]) {
      const result = exerciseSaveInputSchema.safeParse({ ...base, ...extra });
      expect(result.success).toBe(false);
    }
    const result = exerciseSaveInputSchema.safeParse({
      ...base,
      muscleGroupIds: [],
    });
    expect(result.error?.issues[0]?.message).toBe(
      "Choose at least one muscle group.",
    );
  });

  it("accepts distinct ids and refuses a repeated one", () => {
    expect(
      exerciseSaveInputSchema.safeParse({
        ...base,
        muscleGroupIds: [PEITO, TRICEPS],
      }).success,
    ).toBe(true);
    expect(
      exerciseSaveInputSchema.safeParse({
        ...base,
        muscleGroupIds: [PEITO, PEITO],
      }).success,
    ).toBe(false);
  });
});

describe("exerciseMuscleGroups", () => {
  const groups = [group(TRICEPS, "Tríceps"), group(PEITO, "Peito")];

  it("returns the linked groups A-Z", () => {
    expect(
      exerciseMuscleGroups({ muscleGroupIds: [TRICEPS, PEITO] }, groups).map(
        (g) => g.name,
      ),
    ).toEqual(["Peito", "Tríceps"]);
  });

  it.each([
    ["absent", undefined],
    ["a dangling id", ["00000000-0000-4000-8000-0000000000ff"]],
    ["not an array", "Peito"],
    ["non-string entries", [1, null]],
  ])("returns nothing for %s", (_label, muscleGroupIds) => {
    expect(exerciseMuscleGroups({ muscleGroupIds }, groups)).toEqual([]);
  });
});
